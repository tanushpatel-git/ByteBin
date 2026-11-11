import "server-only";

import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { getRedisClient } from "@/server/cache/redis";
import { consumeInMemory, rateLimitKey, type BucketRule, type RateLimitDimension } from "@/server/cache/token-bucket";
import { serverEnv } from "@/lib/env";

export type RateLimitScope = "login" | "register" | "refresh" | "firebase";

const MINUTE = 60_000;

/**
 * The window each bucket refills over. Capacities come from `serverEnv` so they can be tuned per
 * deployment without a code change; the windows are fixed because they encode intent. A bucket the
 * scope does not define for a dimension (`null`) simply is not enforced.
 *
 * IP buckets blunt broad spraying; email buckets blunt credential stuffing aimed at one account from
 * many addresses. Login is looser than register because honest users mistype passwords.
 */
function policyFor(scope: RateLimitScope, dimension: RateLimitDimension): BucketRule | null {
  switch (scope) {
    case "login":
      return dimension === "ip"
        ? { capacity: serverEnv.RATE_LIMIT_LOGIN_IP, windowMs: 15 * MINUTE }
        : { capacity: serverEnv.RATE_LIMIT_LOGIN_EMAIL, windowMs: 15 * MINUTE };
    case "register":
      return dimension === "ip"
        ? { capacity: serverEnv.RATE_LIMIT_REGISTER_IP, windowMs: 60 * MINUTE }
        : { capacity: serverEnv.RATE_LIMIT_REGISTER_EMAIL, windowMs: 60 * MINUTE };
    case "refresh":
      return dimension === "ip" ? { capacity: serverEnv.RATE_LIMIT_REFRESH_IP, windowMs: MINUTE } : null;
    case "firebase":
      return dimension === "ip" ? { capacity: serverEnv.RATE_LIMIT_FIREBASE_IP, windowMs: 15 * MINUTE } : null;
  }
}

/**
 * Atomic refill-and-spend. Running it in Lua keeps the read-modify-write a single round trip, so two
 * concurrent requests can never both spend the last token. Returns { allowed, remaining, retryAfterMs }.
 */
const CONSUME_SCRIPT = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])
local tokens = tonumber(redis.call('HGET', key, 'tokens'))
local updated = tonumber(redis.call('HGET', key, 'updatedAt'))
if tokens == nil then
  tokens = capacity
  updated = now
end
local elapsed = now - updated
if elapsed < 0 then elapsed = 0 end
tokens = math.min(capacity, tokens + elapsed * refill)
local allowed = 0
local retry = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
else
  retry = math.ceil((1 - tokens) / refill)
end
redis.call('HSET', key, 'tokens', tokens, 'updatedAt', now)
redis.call('PEXPIRE', key, ttl)
return { allowed, math.floor(tokens), retry }
`;

export type RateLimitResult = { allowed: boolean; retryAfterSec: number; remaining: number };

/**
 * Spend one token from `key`. Uses the shared Redis bucket when configured, and falls back to the
 * per-instance in-memory bucket if Redis is absent or a call fails — a guard that stops enforcing
 * whenever the cache blips is barely a guard, and the fallback never loosens the limit, only its
 * scope.
 */
export async function consumeRateLimit(key: string, rule: BucketRule): Promise<RateLimitResult> {
  if (serverEnv.RATE_LIMIT_DISABLED) return { allowed: true, retryAfterSec: 0, remaining: rule.capacity };

  const client = getRedisClient();

  if (!client && serverEnv.RATE_LIMIT_REQUIRE_SHARED_STORE) {
    // A deploy that asked for a shared store should fail loudly rather than silently enforce one
    // budget per replica. Throwing surfaces the misconfiguration instead of weakening the limit.
    throw new Error(
      "Rate limiting requires a shared store, but UPSTASH_REDIS_REST_URL/TOKEN are not configured. " +
        "Configure Upstash, or unset RATE_LIMIT_REQUIRE_SHARED_STORE.",
    );
  }

  if (client) {
    try {
      const [allowed, remaining, retryMs] = (await client.eval(CONSUME_SCRIPT, [key], [
        rule.capacity,
        rule.capacity / rule.windowMs,
        Date.now(),
        rule.windowMs,
      ])) as [number, number, number];

      return {
        allowed: Number(allowed) === 1,
        remaining: Number(remaining),
        retryAfterSec: Math.ceil(Number(retryMs) / 1000),
      };
    } catch {
      // Redis hiccup: fall through to the in-memory bucket rather than disabling the guard.
    }
  }

  const decision = consumeInMemory(key, rule);
  return { allowed: decision.allowed, remaining: decision.remaining, retryAfterSec: Math.ceil(decision.retryAfterMs / 1000) };
}

/**
 * Trust forwarded addresses only when the deployment explicitly declares its reverse-proxy hop
 * count. With no trusted proxy configured, user-supplied forwarding headers cannot choose a bucket.
 */
export function clientIp(request: NextRequest): string {
  const trustedHops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "0", 10);
  if (!Number.isInteger(trustedHops) || trustedHops < 1) return "unknown";

  const forwarded = request.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim());
  if (forwarded?.length) {
    // Proxies append hops to the right; select the first address beyond the trusted proxy chain.
    const clientIndex = Math.max(0, forwarded.length - trustedHops);
    const candidate = forwarded[clientIndex];
    if (candidate && isIP(candidate)) return candidate;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  return trustedHops === 1 && realIp && isIP(realIp) ? realIp : "unknown";
}

export function rateLimitedResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    { success: false, message: "Too many attempts. Please try again later.", code: "rate_limited" },
    { status: 429, headers: { "Retry-After": String(Math.max(1, retryAfterSec)) } },
  );
}

/**
 * Applies every bucket the scope defines for the supplied dimensions and returns the first 429, or
 * `null` when the request may proceed. Dimensions are passed in separately so a route can screen the
 * IP before parsing the body and the email once it is known.
 */
export async function enforceRateLimit(
  scope: RateLimitScope,
  checks: Array<{ dimension: RateLimitDimension; value: string | undefined }>,
): Promise<NextResponse | null> {
  for (const { dimension, value } of checks) {
    if (!value) continue;

    const rule = policyFor(scope, dimension);
    if (!rule) continue;

    const result = await consumeRateLimit(rateLimitKey(scope, dimension, value), rule);
    if (!result.allowed) return rateLimitedResponse(result.retryAfterSec);
  }

  return null;
}
