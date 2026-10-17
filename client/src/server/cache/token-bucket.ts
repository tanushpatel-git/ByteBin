/**
 * Token-bucket rate limiting, dependency-free.
 *
 * A bucket starts full with `capacity` tokens and refills continuously at `capacity / windowMs`
 * tokens per millisecond. Each request spends one token; an empty bucket rejects and reports how
 * long until the next token arrives.
 *
 * Continuous refill — rather than a window that resets on the clock — means a burst straddling a
 * window boundary cannot spend the allowance twice, and a caller that waits exactly `retryAfterMs`
 * is guaranteed a token instead of racing a reset.
 *
 * This file holds the pure maths and an in-process store so it stays unit-testable and importable
 * without the `server-only` guard. The Redis-backed shared store lives in `@/server/auth/rate-limit`.
 */
export type BucketRule = { capacity: number; windowMs: number };
export type BucketState = { tokens: number; updatedAt: number };
export type BucketDecision = { allowed: boolean; state: BucketState; remaining: number; retryAfterMs: number };

export type RateLimitDimension = "ip" | "email";

/** Tokens added per millisecond, derived from the rule's budget and window. */
export function refillPerMs(rule: BucketRule): number {
  return rule.capacity / rule.windowMs;
}

/**
 * Spend `cost` tokens from `state` (a missing state means a full, fresh bucket) at `now`. The
 * refill is capped at `capacity`, so an idle bucket cannot bank more than one window's worth.
 */
export function consume(state: BucketState | null | undefined, rule: BucketRule, cost = 1, now = Date.now()): BucketDecision {
  const rate = refillPerMs(rule);
  const base = state ?? { tokens: rule.capacity, updatedAt: now };
  const elapsed = Math.max(0, now - base.updatedAt);
  const tokens = Math.min(rule.capacity, base.tokens + elapsed * rate);

  if (tokens >= cost) {
    const remaining = tokens - cost;
    return { allowed: true, state: { tokens: remaining, updatedAt: now }, remaining: Math.floor(remaining), retryAfterMs: 0 };
  }

  return {
    allowed: false,
    state: { tokens, updatedAt: now },
    remaining: Math.floor(tokens),
    retryAfterMs: Math.ceil((cost - tokens) / rate),
  };
}

/** An untouched bucket is dropped by a sweep once it is older than the widest configured window. */
const MEMORY_STALE_MS = 60 * 60_000;
const MEMORY_SWEEP_THRESHOLD = 10_000;

const memoryBuckets = new Map<string, BucketState>();

/**
 * Process-local fallback used when Redis is not configured or is unreachable. It is per-instance, so
 * a fleet without Redis enforces one budget per replica rather than one per deployment — weaker, but
 * strictly better than failing open and enforcing nothing.
 */
export function consumeInMemory(key: string, rule: BucketRule, now = Date.now()): BucketDecision {
  const decision = consume(memoryBuckets.get(key), rule, 1, now);
  memoryBuckets.set(key, decision.state);

  if (memoryBuckets.size >= MEMORY_SWEEP_THRESHOLD) sweepMemory(now);

  return decision;
}

function sweepMemory(now: number): void {
  for (const [key, state] of memoryBuckets) {
    if (now - state.updatedAt > MEMORY_STALE_MS) memoryBuckets.delete(key);
  }
}

/** Test seam: the in-process buckets live for the whole process, so tests must reset them. */
export function resetMemoryBuckets(): void {
  memoryBuckets.clear();
}

/** Namespaced so a bucket for one endpoint or dimension can never collide with another. */
export function rateLimitKey(scope: string, dimension: RateLimitDimension, value: string): string {
  return `ratelimit:${scope}:${dimension}:${value}`;
}
