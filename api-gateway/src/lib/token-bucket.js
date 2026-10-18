/**
 * Dependency-free token-bucket rate limiting for the gateway, mirroring the client's
 * `client/src/server/cache/token-bucket.ts` so both tiers behave the same way.
 *
 * A bucket starts full with `capacity` tokens and refills continuously at `capacity / windowMs`
 * tokens per millisecond. Each request spends one token; an empty bucket reports how long until the
 * next token arrives. Continuous refill — rather than a window that resets on the clock — means a
 * burst straddling a window boundary cannot double the allowance.
 *
 * The store is process-local. Without a shared cache a fleet enforces one budget per replica
 * (weaker than a global budget, but strictly better than enforcing nothing).
 */

const MEMORY_STALE_MS = 60 * 60_000;
const MEMORY_SWEEP_THRESHOLD = 10_000;

const memoryBuckets = new Map();

/**
 * Spend `cost` tokens from `state` at `now`. `state` being null/undefined means a full, fresh
 * bucket. The refill is capped at `capacity`, so an idle bucket cannot bank more than one window.
 */
function consume(state, capacity, windowMs, cost = 1, now = Date.now()) {
  const rate = capacity / windowMs;
  const base = state ?? { tokens: capacity, updatedAt: now };
  const elapsed = Math.max(0, now - base.updatedAt);
  const tokens = Math.min(capacity, base.tokens + elapsed * rate);

  if (tokens >= cost) {
    const remaining = tokens - cost;
    return {
      allowed: true,
      state: { tokens: remaining, updatedAt: now },
      remaining: Math.floor(remaining),
      retryAfterMs: 0,
    };
  }

  return {
    allowed: false,
    state: { tokens, updatedAt: now },
    remaining: Math.floor(tokens),
    retryAfterMs: Math.ceil((cost - tokens) / rate),
  };
}

/** Drops buckets left untouched for longer than the widest configured window. */
function sweepMemory(now) {
  for (const [key, state] of memoryBuckets) {
    if (now - state.updatedAt > MEMORY_STALE_MS) memoryBuckets.delete(key);
  }
}

function consumeInMemory(key, capacity, windowMs, now = Date.now()) {
  const decision = consume(memoryBuckets.get(key), capacity, windowMs, 1, now);
  memoryBuckets.set(key, decision.state);

  if (memoryBuckets.size >= MEMORY_SWEEP_THRESHOLD) sweepMemory(now);

  return decision;
}

/** Test seam: buckets live for the whole process, so tests must reset them. */
function resetMemoryBuckets() {
  memoryBuckets.clear();
}

/** Namespaced so a bucket for one endpoint or dimension can never collide with another. */
function rateLimitKey(scope, dimension, value) {
  return `ratelimit:${scope}:${dimension}:${value}`;
}

module.exports = { consume, consumeInMemory, rateLimitKey, resetMemoryBuckets };
