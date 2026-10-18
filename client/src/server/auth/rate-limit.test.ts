import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clientIp, consumeRateLimit, enforceRateLimit, rateLimitedResponse } from "./rate-limit";
import { resetMemoryBuckets } from "@/server/cache/token-bucket";

const OVERRIDE_KEYS = ["RATE_LIMIT_DISABLED", "RATE_LIMIT_LOGIN_EMAIL", "RATE_LIMIT_REQUIRE_SHARED_STORE"] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  resetMemoryBuckets();
  for (const key of OVERRIDE_KEYS) saved[key] = process.env[key];
});

afterEach(() => {
  for (const key of OVERRIDE_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for hop", () => {
    const request = new NextRequest("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });

    expect(clientIp(request)).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip and then a shared unknown bucket", () => {
    expect(clientIp(new NextRequest("http://localhost/x", { headers: { "x-real-ip": "9.9.9.9" } }))).toBe("9.9.9.9");
    expect(clientIp(new NextRequest("http://localhost/x"))).toBe("unknown");
  });
});

describe("consumeRateLimit (in-memory fallback)", () => {
  it("allows a burst up to capacity then blocks with a retry delay", async () => {
    const rule = { capacity: 3, windowMs: 60_000 };

    for (let i = 0; i < 3; i++) expect((await consumeRateLimit("test:bucket", rule)).allowed).toBe(true);

    const blocked = await consumeRateLimit("test:bucket", rule);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("allows everything when RATE_LIMIT_DISABLED is set", async () => {
    process.env.RATE_LIMIT_DISABLED = "true";
    const rule = { capacity: 1, windowMs: 60_000 };

    expect((await consumeRateLimit("k", rule)).allowed).toBe(true);
    expect((await consumeRateLimit("k", rule)).allowed).toBe(true);
  });

  it("throws instead of degrading per-instance when a shared store is required but absent", async () => {
    process.env.RATE_LIMIT_REQUIRE_SHARED_STORE = "true";

    await expect(consumeRateLimit("k", { capacity: 1, windowMs: 60_000 })).rejects.toThrow(/shared store/i);
  });
});

describe("enforceRateLimit", () => {
  it("returns null while under budget", async () => {
    expect(await enforceRateLimit("login", [{ dimension: "ip", value: "1.1.1.1" }])).toBeNull();
  });

  it("returns a 429 with Retry-After once the email bucket is spent", async () => {
    process.env.RATE_LIMIT_LOGIN_EMAIL = "2";
    const email = `atta${Math.random()}@example.com`;

    await enforceRateLimit("login", [{ dimension: "email", value: email }]);
    await enforceRateLimit("login", [{ dimension: "email", value: email }]);

    const response = await enforceRateLimit("login", [{ dimension: "email", value: email }]);

    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBeTruthy();
    await expect(response?.json()).resolves.toMatchObject({ success: false, code: "rate_limited" });
  });

  it("ignores a dimension the scope does not define", async () => {
    expect(await enforceRateLimit("refresh", [{ dimension: "email", value: "a@b.c" }])).toBeNull();
  });
});

describe("rateLimitedResponse", () => {
  it("never advertises less than a second", () => {
    const response = rateLimitedResponse(0);

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("1");
  });
});
