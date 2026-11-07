import "server-only";

import { getRedisClient } from "./redis";

/**
 * Every Redis key that can hold per-user state. The exact keys are deleted directly; the rest are
 * namespaced with a variable suffix and found with `SCAN` (never `KEYS`, which blocks the server).
 *
 * - `user:{id}` — the cached session projection
 * - `lib:flags:{id}` / `lib:code:{id}:{projectId}` — Library listing and file-tree caches
 * - `rag:idx:{id}:{projectId}` — RAG index markers
 * - `ratelimit:*:user:{id}` and `ratelimit:*:email:{email}` — token buckets
 *   (`avatar` uses the first shape, auth scopes use the second)
 *
 * `bloom:emails` is intentionally absent: it is a shared Bloom filter whose bits cannot be cleared
 * without risking another account's entry. A deleted email surviving in it only costs one extra
 * Postgres lookup on a future sign-up.
 */
const SCAN_COUNT = 100;

/** Redis `SCAN` takes a glob, so user-controlled values (the email) must not inject wildcards. */
function escapeGlob(value: string): string {
  return value.replace(/[*?[\]\\]/g, "\\$&");
}

async function deleteByPattern(client: NonNullable<ReturnType<typeof getRedisClient>>, pattern: string): Promise<void> {
  let cursor = "0";

  do {
    const [next, keys] = await client.scan(cursor, { match: pattern, count: SCAN_COUNT });
    cursor = String(next);

    if (keys.length > 0) await client.del(...keys);
  } while (cursor !== "0");
}

/**
 * Removes every cache entry scoped to a user. Best-effort: a Redis outage must never keep a deleted
 * account alive, and every remaining key is a cache with a TTL, not a source of truth.
 */
export async function purgeUserCache(userId: string, email: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  const exactKeys = [`user:${userId}`, `lib:flags:${userId}`];
  const patterns = [`lib:code:${userId}:*`, `rag:idx:${userId}:*`, `ratelimit:*:user:${userId}`];

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail) patterns.push(`ratelimit:*:email:${escapeGlob(normalizedEmail)}`);

  try {
    if (exactKeys.length > 0) await client.del(...exactKeys);
  } catch (error) {
    console.error("Could not delete the account's exact Redis keys", error);
  }

  for (const pattern of patterns) {
    try {
      await deleteByPattern(client, pattern);
    } catch (error) {
      console.error(`Could not delete Redis keys matching ${pattern}`, error);
    }
  }
}
