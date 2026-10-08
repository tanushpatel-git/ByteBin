import "server-only";

import { Redis } from "@upstash/redis";
import { serverEnv } from "@/lib/env";

let redis: Redis | null | undefined;

function getRedis() {
  if (redis !== undefined) return redis;

  const url = serverEnv.UPSTASH_REDIS_REST_URL;
  const token = serverEnv.UPSTASH_REDIS_REST_TOKEN;

  redis = url && token ? new Redis({ url, token }) : null;
  if (!redis) console.warn("Upstash Redis not configured — caching disabled");

  return redis;
}

/** The raw Upstash client for callers that need commands beyond get/set — null when unconfigured. */
export function getRedisClient() {
  return getRedis();
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (!client) return null;

  try {
    const data = await client.get(key);
    return data ? (data as T) : null;
  } catch {
    return null;
  }
}

export async function cacheDelete(key: string): Promise<void> {
  const client = getRedis();
  if (!client) return;

  try {
    await client.del(key);
  } catch {
    // cache writes are best-effort
  }
}

export async function cacheSet(key: string, value: unknown, ttl = 3600): Promise<void> {
  const client = getRedis();
  if (!client) return;

  try {
    await client.set(key, value, { ex: ttl });
  } catch {
    // cache writes are best-effort
  }
}
