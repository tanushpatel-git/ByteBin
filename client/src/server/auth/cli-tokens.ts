import "server-only";

import { query, queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";
import { generateRefreshToken, hashRefreshToken } from "@/server/auth/refresh-token-secret";
import { CLI_TOKEN_MAX_AGE } from "@/lib/session";
import type { SessionRequestContext } from "@/server/auth/refresh-tokens";

/**
 * The CLI session store — deliberately NOT `refresh-tokens.ts`.
 *
 * That table's three safety features all break a terminal client: single-use rotation loses the
 * token whenever a `Set-Cookie` is missed or raced, reuse-detection revokes the whole account on a
 * benign replay, and "one live session per account" lets a dashboard sign-in kill `byte push`. The
 * CLI holds its credential in `~/.bytebin/credentials.json`, refreshes it at most a few times an
 * hour, and cannot see response cookies in any reliable way — so the token here is opaque,
 * long-lived, and stable. Every use *slides* `expires_at` seven days forward instead of replacing
 * the token: actively used CLIs stay logged in, idle ones expire on their own.
 *
 * The token is still stored as a SHA-256 digest, so a database leak yields nothing replayable.
 */

export type IssuedCliToken = { token: string; expiresAt: Date };

export type UsedCliToken = { userId: string; expiresAt: Date };

function expiry(): Date {
  return new Date(Date.now() + CLI_TOKEN_MAX_AGE * 1000);
}

/** Postgres has no TTL index; every issue sweeps the rows that have already lapsed. */
async function pruneExpiredCliTokens(): Promise<void> {
  try {
    await query("DELETE FROM cli_tokens WHERE expires_at < now()");
  } catch (error) {
    // Housekeeping must never be the reason a sign-in fails.
    console.error("Failed to prune expired CLI tokens", error);
  }
}

export async function issueCliToken(userId: string, context: SessionRequestContext): Promise<IssuedCliToken> {
  if (!isValidUuid(userId)) throw new Error("Cannot issue a CLI token for a non-uuid user id");

  const token = generateRefreshToken();

  const row = await queryOne<{ expires_at: Date }>(
    `INSERT INTO cli_tokens (user_id, token_hash, device_info, user_agent, expires_at, last_used_at)
     VALUES ($1, $2, $3, $4, $5, now())
     RETURNING expires_at`,
    [userId, hashRefreshToken(token), context.deviceInfo, context.userAgent, expiry()],
  );

  if (!row) throw new Error("Failed to issue CLI token");

  void pruneExpiredCliTokens();

  return { token, expiresAt: row.expires_at };
}

/**
 * Validate a presented CLI token and slide its expiry seven days forward, in one UPDATE: an unknown,
 * revoked, or expired token matches no row and returns null (the caller reports a plain 401), while a
 * live one comes back with its new expiry. No rotation, no replay classification — the token the CLI
 * stored last week is still the token that works.
 */
export async function touchCliToken(token: string): Promise<UsedCliToken | null> {
  const row = await queryOne<{ user_id: string; expires_at: Date }>(
    `UPDATE cli_tokens
        SET expires_at = now() + $2::double precision * interval '1 second',
            last_used_at = now(),
            updated_at = now()
      WHERE token_hash = $1
        AND revoked_at IS NULL
        AND expires_at > now()
      RETURNING user_id, expires_at`,
    [hashRefreshToken(token), CLI_TOKEN_MAX_AGE],
  );

  if (!row) return null;

  return { userId: row.user_id, expiresAt: row.expires_at };
}

/** `byte logout`: retire this machine's token server-side so it cannot be replayed from a stale file. */
export async function revokeCliToken(token: string | undefined, reason: string): Promise<void> {
  if (!token) return;

  await query(
    "UPDATE cli_tokens SET revoked_at = now(), revoke_reason = $2, updated_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
    [hashRefreshToken(token), reason],
  );
}

/** "Log out everywhere" on the web also ends every CLI session; `ON DELETE CASCADE` covers deletion. */
export async function revokeAllCliTokens(userId: string, reason: string): Promise<number> {
  if (!isValidUuid(userId)) return 0;

  const result = await query(
    "UPDATE cli_tokens SET revoked_at = now(), revoke_reason = $2, updated_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId, reason],
  );

  return result.rowCount ?? 0;
}
