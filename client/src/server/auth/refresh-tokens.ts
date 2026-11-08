import "server-only";

import type { PoolClient } from "pg";
import { query, queryOne, withTransaction } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";
import { generateRefreshToken, hashRefreshToken } from "@/server/auth/refresh-token-secret";
import { REFRESH_TOKEN_MAX_AGE } from "@/lib/session";

/**
 * A refresh token can legitimately be presented twice in a very short window: the client fires a
 * refresh while several requests are in flight and two of them slip through before the first
 * response lands. Inside this window we treat a replay as noise instead of an attack.
 */
export const REFRESH_REUSE_GRACE_MS = 10_000;

/**
 * Why a token was retired when a *newer* session replaced it. Kept distinct from `"rotated"` so a
 * superseded token is never mistaken for a stolen-and-replayed one.
 */
export const SUPERSEDE_REASON = "superseded";

export type SessionRequestContext = { deviceInfo: string; userAgent: string };

export type IssuedRefreshToken = { token: string; sessionId: string; expiresAt: Date };

export type RotateResult =
  | { outcome: "ok"; token: string; sessionId: string; expiresAt: Date; userId: string }
  /** Benign duplicate submit: the caller should retry once with the newest cookie. */
  | { outcome: "race" }
  /** A rotated/revoked token came back later than the grace window: assume theft, session is dead. */
  | { outcome: "reused" }
  /** A newer session on another device retired this one: only this (older) caller is logged out. */
  | { outcome: "superseded" }
  | { outcome: "invalid" };

export type ActiveSession = {
  id: string;
  deviceInfo: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
};

type RefreshTokenRow = {
  id: string;
  user_id: string;
  token_hash: string;
  device_info: string;
  user_agent: string;
  expires_at: Date;
  last_used_at: Date | null;
  revoked_at: Date | null;
  revoke_reason: string | null;
  rotated_at: Date | null;
  replaced_by_token_hash: string | null;
  created_at: Date;
};

function expiry() {
  return new Date(Date.now() + REFRESH_TOKEN_MAX_AGE * 1000);
}

/** The subset of a row needed to judge a replay; kept small so the decision stays trivially testable. */
type RevokedRecord = Pick<RefreshTokenRow, "revoked_at" | "rotated_at" | "revoke_reason">;

/**
 * A presented token that is already revoked can mean three very different things, so the branch
 * lives in one pure place instead of inside the SQL transaction:
 *
 * - `race`       — rotated moments ago; the client double-fired. Let it retry with the newest cookie.
 * - `superseded` — a newer session on another device retired it; this caller fails alone, without
 *                  touching the live session.
 * - `reused`     — a revoked token returned after the grace window; assume theft and kill every
 *                  session for the account.
 */
export function classifyRevokedReplay(record: RevokedRecord, now = Date.now()): "race" | "superseded" | "reused" {
  if (record.revoke_reason === SUPERSEDE_REASON) return "superseded";
  if (!record.revoked_at) return "reused";

  const benign = Boolean(record.rotated_at) && now - record.revoked_at.getTime() <= REFRESH_REUSE_GRACE_MS;
  return benign ? "race" : "reused";
}

/**
 * Serialises every refresh/issue for one account inside a transaction. This is what makes "one live
 * session per account" hold under concurrency, and it removes the deadlock that revoking a user's
 * other tokens would otherwise create when two rotations run at once. A transaction-scoped advisory
 * lock releases itself on COMMIT/ROLLBACK, so a crashed request cannot wedge the account.
 */
async function withAccountLock<T>(userId: string, work: (client: PoolClient) => Promise<T>): Promise<T> {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1::text))", [userId]);
    return work(client);
  });
}

/**
 * Postgres has no TTL index, so expired rows would pile up forever. Every issue sweeps the ones that
 * have already lapsed — cheap, because `expires_at` is indexed and the delete touches almost nothing.
 */
async function pruneExpiredRefreshTokens(): Promise<void> {
  try {
    await query("DELETE FROM refresh_tokens WHERE expires_at < now()");
  } catch (error) {
    // Housekeeping must never be the reason a sign-in fails.
    console.error("Failed to prune expired refresh tokens", error);
  }
}

export async function issueRefreshToken(userId: string, context: SessionRequestContext): Promise<IssuedRefreshToken> {
  if (!isValidUuid(userId)) throw new Error("Cannot issue a refresh token for a non-uuid user id");

  const token = generateRefreshToken();

  const row = await withAccountLock(userId, async (client) => {
    // Signing in elsewhere ends the previous device's session: one live session per account. Doing it
    // under the account lock stops two simultaneous sign-ins from each leaving a token behind.
    await revokeAllRefreshTokens(userId, SUPERSEDE_REASON, client);

    const inserted = await client.query<RefreshTokenRow>(
      `INSERT INTO refresh_tokens (user_id, token_hash, device_info, user_agent, expires_at, last_used_at)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING id, expires_at`,
      [userId, hashRefreshToken(token), context.deviceInfo, context.userAgent, expiry()],
    );

    return inserted.rows[0] ?? null;
  });

  if (!row) throw new Error("Failed to issue refresh token");

  void pruneExpiredRefreshTokens();

  return { token, sessionId: row.id, expiresAt: row.expires_at };
}

/**
 * Single-use rotation: the presented token is revoked and a fresh one is issued in its place.
 * Presenting an already-rotated token outside the grace window revokes every session for that
 * user, on the assumption the token was stolen and the attacker still has it.
 *
 * Every rotation also retires the account's other live tokens, so exactly one session is active.
 */
export async function rotateRefreshToken(token: string, context: SessionRequestContext): Promise<RotateResult> {
  const tokenHash = hashRefreshToken(token);

  // Resolve the owner unlocked, so we know which account to serialise on. No row, nothing to rotate.
  const owner = await queryOne<{ user_id: string }>("SELECT user_id FROM refresh_tokens WHERE token_hash = $1", [tokenHash]);
  if (!owner) return { outcome: "invalid" };

  return withAccountLock(owner.user_id, async (client) => {
    // Re-read under the lock: another rotation for this account may have committed between the lookup
    // above and acquiring the lock, and this read is the one that decides.
    const found = await client.query<RefreshTokenRow>("SELECT * FROM refresh_tokens WHERE token_hash = $1", [tokenHash]);

    const record = found.rows[0];

    if (!record) return { outcome: "invalid" };
    if (record.expires_at.getTime() <= Date.now()) return { outcome: "invalid" };

    if (record.revoked_at) {
      const replay = classifyRevokedReplay(record);

      if (replay === "superseded") return { outcome: "superseded" };

      if (replay === "reused") {
        await revokeAllRefreshTokens(record.user_id, "refresh-token-reuse", client);
        return { outcome: "reused" };
      }

      return { outcome: "race" };
    }

    const next = generateRefreshToken();
    const nextHash = hashRefreshToken(next);

    // `revoked_at IS NULL` is the single-use lock: if a concurrent refresh already claimed this token
    // this UPDATE matches nothing (`rowCount === 0`) and no replacement is minted. Without it, one
    // presented token would hand out two live tokens.
    const claim = await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = now(), rotated_at = now(), replaced_by_token_hash = $2, revoke_reason = 'rotated', updated_at = now()
        WHERE id = $1 AND revoked_at IS NULL`,
      [record.id, nextHash],
    );

    if (claim.rowCount === 0) return { outcome: "race" };

    // One live session per account: retire every other token before the replacement is inserted, so
    // exactly one survives and the new row is not caught by its own sweep.
    await revokeAllRefreshTokens(record.user_id, SUPERSEDE_REASON, client);

    const replacement = await client.query<{ id: string; expires_at: Date }>(
      `INSERT INTO refresh_tokens (user_id, token_hash, device_info, user_agent, expires_at, last_used_at)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING id, expires_at`,
      [
        record.user_id,
        nextHash,
        context.deviceInfo || record.device_info,
        context.userAgent || record.user_agent,
        expiry(),
      ],
    );

    const issued = replacement.rows[0];
    if (!issued) throw new Error("Failed to rotate refresh token");

    return {
      outcome: "ok",
      token: next,
      sessionId: issued.id,
      expiresAt: issued.expires_at,
      userId: record.user_id,
    };
  });
}

/**
 * Identify the owner of a refresh token without rotating it. Lets "log out everywhere" work even
 * when the caller's access token has already expired.
 */
export async function findRefreshTokenUserId(token: string | undefined): Promise<string | null> {
  if (!token) return null;

  const row = await queryOne<{ user_id: string }>("SELECT user_id FROM refresh_tokens WHERE token_hash = $1", [
    hashRefreshToken(token),
  ]);

  return row?.user_id ?? null;
}

export async function revokeRefreshToken(token: string | undefined, reason: string): Promise<void> {
  if (!token) return;

  await query(
    "UPDATE refresh_tokens SET revoked_at = now(), revoke_reason = $2, updated_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
    [hashRefreshToken(token), reason],
  );
}

export async function revokeAllRefreshTokens(
  userId: string,
  reason: string,
  client?: { query: (text: string, values?: unknown[]) => Promise<{ rowCount: number | null }> },
): Promise<number> {
  if (!isValidUuid(userId)) return 0;

  const runner = client ?? { query: async (text: string, values?: unknown[]) => await query(text, values) };
  const result = await runner.query(
    "UPDATE refresh_tokens SET revoked_at = now(), revoke_reason = $2, updated_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId, reason],
  );

  return result.rowCount ?? 0;
}

/**
 * Every live session for the account, with the one matching `currentToken` flagged. The flag is
 * computed inside the query (the token is hashed here, never stored raw), so listing sessions is one
 * round trip instead of a session read followed by a separate "which one is current" lookup.
 */
export async function listActiveSessions(
  userId: string,
  currentToken?: string,
): Promise<(ActiveSession & { current: boolean })[]> {
  if (!isValidUuid(userId)) return [];

  const result = await query<{
    id: string;
    device_info: string;
    created_at: Date;
    last_used_at: Date | null;
    expires_at: Date;
    current: boolean;
  }>(
    `SELECT id,
            device_info,
            created_at,
            last_used_at,
            expires_at,
            COALESCE(token_hash = $2, false) AS current
       FROM refresh_tokens
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
      ORDER BY last_used_at DESC`,
    [userId, currentToken ? hashRefreshToken(currentToken) : null],
  );

  return result.rows.map((row) => ({
    id: row.id,
    deviceInfo: row.device_info,
    createdAt: row.created_at.toISOString(),
    lastUsedAt: row.last_used_at ? row.last_used_at.toISOString() : null,
    expiresAt: row.expires_at.toISOString(),
    current: row.current,
  }));
}

export async function revokeSession(userId: string, sessionId: string, reason = "revoked-by-user"): Promise<boolean> {
  if (!isValidUuid(userId) || !isValidUuid(sessionId)) return false;

  const result = await query(
    "UPDATE refresh_tokens SET revoked_at = now(), revoke_reason = $3, updated_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
    [sessionId, userId, reason],
  );

  return (result.rowCount ?? 0) > 0;
}

/** The session row id for a presented cookie, so `/api/auth/sessions` can flag which one is current. */
export async function findRefreshTokenSessionId(token: string | undefined): Promise<string | null> {
  if (!token) return null;

  const row = await queryOne<{ id: string }>("SELECT id FROM refresh_tokens WHERE token_hash = $1", [
    hashRefreshToken(token),
  ]);

  return row?.id ?? null;
}
