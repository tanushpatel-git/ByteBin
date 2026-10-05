import "server-only";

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
  const row = await queryOne<RefreshTokenRow>(
    `INSERT INTO refresh_tokens (user_id, token_hash, device_info, user_agent, expires_at, last_used_at)
     VALUES ($1, $2, $3, $4, $5, now())
     RETURNING id, expires_at`,
    [userId, hashRefreshToken(token), context.deviceInfo, context.userAgent, expiry()],
  );

  if (!row) throw new Error("Failed to issue refresh token");

  void pruneExpiredRefreshTokens();

  return { token, sessionId: row.id, expiresAt: row.expires_at };
}

/**
 * Single-use rotation: the presented token is revoked and a fresh one is issued in its place.
 * Presenting an already-rotated token outside the grace window revokes every session for that
 * user, on the assumption the token was stolen and the attacker still has it.
 */
export async function rotateRefreshToken(token: string, context: SessionRequestContext): Promise<RotateResult> {
  return withTransaction(async (client) => {
    const found = await client.query<RefreshTokenRow>("SELECT * FROM refresh_tokens WHERE token_hash = $1", [
      hashRefreshToken(token),
    ]);

    const record = found.rows[0];

    if (!record) return { outcome: "invalid" };
    if (record.expires_at.getTime() <= Date.now()) return { outcome: "invalid" };

    if (record.revoked_at) {
      const age = Date.now() - record.revoked_at.getTime();
      const benign = Boolean(record.rotated_at) && age <= REFRESH_REUSE_GRACE_MS;

      if (benign) return { outcome: "race" };

      await revokeAllRefreshTokens(record.user_id, "refresh-token-reuse", client);
      return { outcome: "reused" };
    }

    const next = generateRefreshToken();
    const nextHash = hashRefreshToken(next);

    // `revoked_at IS NULL` is the single-use lock, and it is enforced by Postgres holding a row lock
    // for the rest of this transaction: if a concurrent refresh already claimed this token, this
    // UPDATE matches nothing (`rowCount === 0`) and no replacement is minted. Without it, one
    // presented token would hand out two live tokens.
    const claim = await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = now(), rotated_at = now(), replaced_by_token_hash = $2, revoke_reason = 'rotated', updated_at = now()
        WHERE id = $1 AND revoked_at IS NULL`,
      [record.id, nextHash],
    );

    if (claim.rowCount === 0) return { outcome: "race" };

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

export async function listActiveSessions(userId: string): Promise<ActiveSession[]> {
  if (!isValidUuid(userId)) return [];

  const result = await query<{
    id: string;
    device_info: string;
    created_at: Date;
    last_used_at: Date | null;
    expires_at: Date;
  }>(
    `SELECT id, device_info, created_at, last_used_at, expires_at
       FROM refresh_tokens
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
      ORDER BY last_used_at DESC`,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    deviceInfo: row.device_info,
    createdAt: row.created_at.toISOString(),
    lastUsedAt: row.last_used_at ? row.last_used_at.toISOString() : null,
    expiresAt: row.expires_at.toISOString(),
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
