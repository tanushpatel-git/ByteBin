import "server-only";

import { cache } from "react";
import connectDb from "@/server/db/connect";
import { User, UserDocument } from "@/server/db/models/user.model";
import { toSessionUser, SessionUser } from "@/server/db/user.repository";
import { verifyAccessToken } from "@/server/auth/access-token";
import { cacheGet, cacheSet } from "@/server/cache/redis";

export const SESSION_CACHE_TTL = 3600;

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

  const cacheKey = `user:${userId}`;
  const cached = await cacheGet<SessionUser>(cacheKey);
  if (cached) return cached;

  await connectDb();
  const user = (await User.findById(userId).select("-password")) as UserDocument | null;
  if (!user) return null;

  const sessionUser = toSessionUser(user);
  await cacheSet(cacheKey, sessionUser, SESSION_CACHE_TTL);

  return sessionUser;
});