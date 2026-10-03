import "server-only";

import mongoose from "mongoose";

import connectDb from "@/server/db/connect";
import { RefreshToken, RefreshTokenDocument } from "@/server/db/models/refresh-token.model";
import { generateRefreshToken, hashRefreshToken } from "@/server/auth/refresh-token-secret";
import { REFRESH_TOKEN_MAX_AGE } from "@/lib/session";

/**
 * A refresh token can legitimately be presented twice in a very short window: the client fires a
 * refresh while several requests are in flight and two of them slip through before the first
 * response lands. Inside this window we treat a replay as noise instead of an attack.
 */
export const REFRESH_REUSE_GRACE_MS = 10_000;

export type SessionRequestContext = { deviceInfo: string; userAgent: string };

export type IssuedRefreshToken = { token: string; sessionId: string; expiresAt: Date };

export type RotateResult =
  | { outcome: "ok"; token: string; sessionId: string; expiresAt: Date; userId: string }
  /** Benign duplicate submit: the caller should retry once with the newest cookie. */
  | { outcome: "race" }
  /** A rotated/revoked token came back later than the grace window: assume theft, session is dead. */
  | { outcome: "reused" }
  | { outcome: "invalid" };

export type ActiveSession = {
  id: string;
  deviceInfo: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
};

function expiry() {
  return new Date(Date.now() + REFRESH_TOKEN_MAX_AGE * 1000);
}

export async function issueRefreshToken(userId: string, context: SessionRequestContext): Promise<IssuedRefreshToken> {
  await connectDb();

  const token = generateRefreshToken();
  const record = (await RefreshToken.create({
    userId,
    tokenHash: hashRefreshToken(token),
    deviceInfo: context.deviceInfo,
    userAgent: context.userAgent,
    expiresAt: expiry(),
    lastUsedAt: new Date(),
  })) as RefreshTokenDocument;

  return { token, sessionId: record._id.toString(), expiresAt: record.expiresAt };
}

/**
 * Single-use rotation: the presented token is revoked and a fresh one is issued in its place.
 * Presenting an already-rotated token outside the grace window revokes every session for that
 * user, on the assumption the token was stolen and the attacker still has it.
 */
export async function rotateRefreshToken(token: string, context: SessionRequestContext): Promise<RotateResult> {
  await connectDb();

  const record = (await RefreshToken.findOne({ tokenHash: hashRefreshToken(token) })) as RefreshTokenDocument | null;

  if (!record) return { outcome: "invalid" };
  if (record.expiresAt.getTime() <= Date.now()) return { outcome: "invalid" };

  if (record.revokedAt) {
    const age = Date.now() - record.revokedAt.getTime();
    const benign = Boolean(record.rotatedAt) && age <= REFRESH_REUSE_GRACE_MS;

    if (benign) return { outcome: "race" };

    await revokeAllRefreshTokens(record.userId.toString(), "refresh-token-reuse");
    return { outcome: "reused" };
  }

  const next = generateRefreshToken();
  const nextHash = hashRefreshToken(next);

  // The `revokedAt: null` filter makes this the single-use lock: if a concurrent refresh already
  // claimed this token, `modifiedCount` is 0 and no replacement is minted. Without the check, one
  // presented token would hand out two live tokens.
  const claim = await RefreshToken.updateOne(
    { _id: record._id, revokedAt: null },
    { $set: { revokedAt: new Date(), rotatedAt: new Date(), replacedByTokenHash: nextHash, revokeReason: "rotated" } },
  );

  if ((claim.modifiedCount ?? 0) === 0) return { outcome: "race" };

  const replacement = (await RefreshToken.create({
    userId: record.userId,
    tokenHash: nextHash,
    deviceInfo: context.deviceInfo || record.deviceInfo,
    userAgent: context.userAgent || record.userAgent,
    expiresAt: expiry(),
    lastUsedAt: new Date(),
  })) as RefreshTokenDocument;

  return {
    outcome: "ok",
    token: next,
    sessionId: replacement._id.toString(),
    expiresAt: replacement.expiresAt,
    userId: record.userId.toString(),
  };
}

/**
 * Identify the owner of a refresh token without rotating it. Lets "log out everywhere" work even
 * when the caller's access token has already expired.
 */
export async function findRefreshTokenUserId(token: string | undefined): Promise<string | null> {
  if (!token) return null;

  await connectDb();
  const record = (await RefreshToken.findOne({ tokenHash: hashRefreshToken(token) }).select("userId")) as
    | RefreshTokenDocument
    | null;

  return record ? record.userId.toString() : null;
}

export async function revokeRefreshToken(token: string | undefined, reason: string): Promise<void> {
  if (!token) return;

  await connectDb();
  await RefreshToken.updateOne({ tokenHash: hashRefreshToken(token), revokedAt: null }, { $set: { revokedAt: new Date(), revokeReason: reason } });
}

export async function revokeAllRefreshTokens(userId: string, reason: string): Promise<number> {
  await connectDb();
  const result = await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: reason } },
  );
  return result.modifiedCount ?? 0;
}

export async function listActiveSessions(userId: string): Promise<ActiveSession[]> {
  await connectDb();

  const records = (await RefreshToken.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1 })
    .select("deviceInfo createdAt lastUsedAt expiresAt")
    .lean()) as Array<RefreshTokenDocument & { createdAt: Date }>;

  return records.map((record) => ({
    id: record._id.toString(),
    deviceInfo: record.deviceInfo,
    createdAt: record.createdAt.toISOString(),
    lastUsedAt: record.lastUsedAt ? record.lastUsedAt.toISOString() : null,
    expiresAt: record.expiresAt.toISOString(),
  }));
}

export async function revokeSession(userId: string, sessionId: string, reason = "revoked-by-user"): Promise<boolean> {
  if (!mongoose.isValidObjectId(sessionId)) return false;

  await connectDb();
  const result = await RefreshToken.updateOne(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: reason } },
  );
  return (result.modifiedCount ?? 0) > 0;
}