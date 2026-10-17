import { createHash, randomBytes } from "node:crypto";

/** 48 random bytes gives 384 bits of entropy; the token is unguessable and never brute-forceable. */
export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

/**
 * Refresh tokens are stored as SHA-256 digests so a database leak cannot be replayed against the
 * API. SHA-256 (not bcrypt) is correct here: the input is already 384 bits of entropy, so there is
 * nothing to brute-force and lookups stay indexable.
 */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}