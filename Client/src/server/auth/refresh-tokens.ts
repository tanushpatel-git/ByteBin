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
