import "server-only";

import { cache } from "react";
import { findUserById, toSessionUser, SessionUser } from "@/server/db/user.repository";
import { verifyAccessToken } from "@/server/auth/access-token";
import { cacheGet, cacheSet } from "@/server/cache/redis";

export const SESSION_CACHE_TTL = 3600;

/**
 * Load a user by id and cache the result. Shared by the two entry points below so the Redis key and
 * the projection live in exactly one place.
 */
const loadUserById = cache(async (userId: string): Promise<SessionUser | null> => {
  const cacheKey = `user:${userId}`;
  const cached = await cacheGet<SessionUser>(cacheKey);
  if (cached) return { ...cached, avatarUrl: cached.avatarUrl ?? "" };

  const user = await findUserById(userId);
  if (!user) return null;

  const sessionUser = toSessionUser(user);
  await cacheSet(cacheKey, sessionUser, SESSION_CACHE_TTL);

  return sessionUser;
});

/**
 * Resolve the signed-in user from a bearer access token, using Redis as a read-through cache.
 * Returns null when the token is missing, invalid, expired, or the user no longer exists.
 */
export const getSessionUser = cache(async (token: string | undefined): Promise<SessionUser | null> => {
  if (!token) return null;

  let userId: string;
  try {
    userId = verifyAccessToken(token).userId;
  } catch {
    return null;
  }
  if (!userId) return null;

  return loadUserById(userId);
});

/**
 * The refresh path already holds the user id from the rotated token row, so it must not go back
 * through token verification — the access token it would need is exactly the one that just expired.
 */
export async function getSessionUserById(userId: string): Promise<SessionUser | null> {
  if (!userId) return null;

  return loadUserById(userId);
}
