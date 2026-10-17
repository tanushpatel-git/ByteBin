import { beforeEach, describe, expect, it } from "vitest";
import { consume, consumeInMemory, rateLimitKey, refillPerMs, resetMemoryBuckets, type BucketRule } from "./token-bucket";

const RULE: BucketRule = { capacity: 10, windowMs: 15 * 60_000 };

describe("refillPerMs", () => {
  it("spreads the capacity across the window", () => {
    expect(refillPerMs({ capacity: 60, windowMs: 60_000 })).toBeCloseTo(0.001);
  });
});

describe("consume", () => {
  it("starts a fresh bucket full and allows a burst up to capacity", () => {
    let state;

    for (let i = 0; i < RULE.capacity; i++) {
      const decision = consume(state, RULE, 1, 0);
      expect(decision.allowed).toBe(true);
      state = decision.state;
    }

    const spent = consume(state, RULE, 1, 0);
    expect(spent.allowed).toBe(false);
    expect(spent.remaining).toBe(0);
  });

  it("reports how long until the next token and honours it", () => {
    const drained = consume({ tokens: 0, updatedAt: 0 }, RULE, 1, 0);
    expect(drained.allowed).toBe(false);

    // One token refills after windowMs / capacity milliseconds.
    const waitMs = RULE.windowMs / RULE.capacity;
    expect(drained.retryAfterMs).toBe(Math.ceil(waitMs));

    expect(consume(drained.state, RULE, 1, waitMs).allowed).toBe(true);
    expect(consume(drained.state, RULE, 1, waitMs - 1).allowed).toBe(false);
  });

  it("caps refill at capacity so idling cannot bank more than one window", () => {
    const decision = consume({ tokens: 0, updatedAt: 0 }, RULE, 1, RULE.windowMs * 100);
    expect(decision.allowed).toBe(true);
    expect(decision.remaining).toBe(RULE.capacity - 1);
  });

  it("clamps a clock that runs backwards", () => {
    const decision = consume({ tokens: 1, updatedAt: 1000 }, RULE, 1, 500);
    expect(decision.allowed).toBe(true);
    expect(decision.state.tokens).toBe(0);
  });
});

describe("consumeInMemory", () => {
  beforeEach(() => resetMemoryBuckets());

  it("enforces the budget across calls for the same key", () => {
    const key = rateLimitKey("login", "ip", "1.2.3.4");

    for (let i = 0; i < RULE.capacity; i++) expect(consumeInMemory(key, RULE, 0).allowed).toBe(true);
    expect(consumeInMemory(key, RULE, 0).allowed).toBe(false);
  });

  it("keeps a separate budget per key", () => {
    const rule: BucketRule = { capacity: 1, windowMs: 60_000 };

    expect(consumeInMemory(rateLimitKey("login", "ip", "a"), rule, 0).allowed).toBe(true);
    expect(consumeInMemory(rateLimitKey("login", "ip", "b"), rule, 0).allowed).toBe(true);
  });
});

describe("rateLimitKey", () => {
  it("namespaces by scope and dimension", () => {
    expect(rateLimitKey("login", "email", "a@b.c")).toBe("ratelimit:login:email:a@b.c");
  });
});
