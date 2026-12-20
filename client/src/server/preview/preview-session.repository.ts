import "server-only";

import { query, queryOne, withTransaction } from "@/server/db/connect";

export const PREVIEW_ACTIVE_STATUSES = ["creating", "starting", "running"] as const;
export type PreviewStatus = (typeof PREVIEW_ACTIVE_STATUSES)[number] | "failed" | "stopped" | "expired";

export type PreviewSessionRow = {
  id: string;
  user_id: string;
  repo_id: string;
  sandbox_name: string;
  branch: string;
  status: PreviewStatus;
  frontend_url: string | null;
  backend_url: string | null;
  project_root: string | null;
  logs: string;
  error: string | null;
  expires_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

type PreviewUpdate = Partial<Pick<PreviewSessionRow, "status" | "frontend_url" | "backend_url" | "project_root" | "logs" | "error" | "expires_at">>;

const UPDATE_COLUMNS: Record<keyof PreviewUpdate, string> = {
  status: "status",
  frontend_url: "frontend_url",
  backend_url: "backend_url",
  project_root: "project_root",
  logs: "logs",
  error: "error",
  expires_at: "expires_at",
};

/** API shape: camel-cased, no user/repo ownership fields beyond what the caller already knows. */
export function publicPreviewSession(row: PreviewSessionRow) {
  return {
    id: row.id,
    sandboxName: row.sandbox_name,
    branch: row.branch,
    status: row.status,
    previewUrl: row.frontend_url,
    backendUrl: row.backend_url,
    projectRoot: row.project_root,
    logs: row.logs,
    error: row.error,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Sandbox sessions die at their Vercel timeout; stop reporting them as live once that time passes. */
export async function expireStalePreviewSessions(): Promise<void> {
  await query(
    `UPDATE git_preview_sessions SET status = 'expired', updated_at = now()
      WHERE status IN ('creating', 'starting', 'running') AND expires_at IS NOT NULL AND expires_at < now()`,
  );
}

export async function findActivePreviewSession(userId: string, repoId: string): Promise<PreviewSessionRow | null> {
  await expireStalePreviewSessions();
  return queryOne<PreviewSessionRow>(
    `SELECT * FROM git_preview_sessions
      WHERE user_id = $1 AND repo_id = $2 AND status IN ('creating', 'starting', 'running')
      ORDER BY created_at DESC LIMIT 1`,
    [userId, repoId],
  );
}

export async function findPreviewSession(userId: string, sessionId: string): Promise<PreviewSessionRow | null> {
  await expireStalePreviewSessions();
  return queryOne<PreviewSessionRow>("SELECT * FROM git_preview_sessions WHERE id = $1 AND user_id = $2", [sessionId, userId]);
}

export async function createPreviewSession(input: {
  userId: string;
  repoId: string;
  sandboxName: string;
  branch: string;
  timeoutMs: number;
}): Promise<PreviewSessionRow> {
  const row = await queryOne<PreviewSessionRow>(
    `INSERT INTO git_preview_sessions (user_id, repo_id, sandbox_name, branch, status, expires_at)
     VALUES ($1, $2, $3, $4, 'creating', now() + make_interval(secs => $5))
     RETURNING *`,
    [input.userId, input.repoId, input.sandboxName, input.branch, Math.ceil(input.timeoutMs / 1000)],
  );
  if (!row) throw new Error("Could not create the preview session");
  return row;
}

export type CreatePreviewResult =
  | { ok: true; session: PreviewSessionRow }
  | { ok: false; reason: string };

/**
 * Counts and insert share one transaction and a transaction-scoped advisory lock. Without the lock,
 * two simultaneous requests could both see "9 active" and create the tenth sandbox — exactly the
 * Hobby concurrency ceiling we are trying not to cross.
 */
export async function createPreviewSessionGuarded(
  input: { userId: string; repoId: string; sandboxName: string; branch: string; timeoutMs: number },
  limits: { maxPerUser: number; maxActive: number; creationsPerMonth: number },
): Promise<CreatePreviewResult> {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", ["bytebin-preview-create"]);
    await client.query(
      `UPDATE git_preview_sessions SET status = 'expired', updated_at = now()
        WHERE status IN ('creating', 'starting', 'running') AND expires_at IS NOT NULL AND expires_at < now()`,
    );

    const existing = await client.query<PreviewSessionRow>(
      `SELECT * FROM git_preview_sessions
        WHERE user_id = $1 AND repo_id = $2 AND status IN ('creating', 'starting', 'running')
        ORDER BY created_at DESC LIMIT 1`,
      [input.userId, input.repoId],
    );
    if (existing.rows[0]) return { ok: true as const, session: existing.rows[0] };

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const active = await client.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM git_preview_sessions WHERE status IN ('creating', 'starting', 'running')`,
    );
    const userActive = await client.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM git_preview_sessions
        WHERE user_id = $1 AND status IN ('creating', 'starting', 'running')`,
      [input.userId],
    );
    const createdThisMonth = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM git_preview_sessions WHERE user_id = $1 AND created_at >= $2",
      [input.userId, monthStart],
    );

    if (Number(userActive.rows[0]?.count ?? 0) >= limits.maxPerUser) {
      return { ok: false as const, reason: `You already have ${limits.maxPerUser} live preview(s). Stop one before starting another.` };
    }
    if (Number(active.rows[0]?.count ?? 0) >= limits.maxActive) {
      return { ok: false as const, reason: "ByteBin has reached its live preview capacity. Please try again shortly." };
    }
    if (Number(createdThisMonth.rows[0]?.count ?? 0) >= limits.creationsPerMonth) {
      return { ok: false as const, reason: "Your monthly preview allowance is exhausted. Please try again next month." };
    }

    const inserted = await client.query<PreviewSessionRow>(
      `INSERT INTO git_preview_sessions (user_id, repo_id, sandbox_name, branch, status, expires_at)
       VALUES ($1, $2, $3, $4, 'creating', now() + make_interval(secs => $5))
       RETURNING *`,
      [input.userId, input.repoId, input.sandboxName, input.branch, Math.ceil(input.timeoutMs / 1000)],
    );
    if (!inserted.rows[0]) return { ok: false as const, reason: "Could not create the preview session" };
    return { ok: true as const, session: inserted.rows[0] };
  });
}

export async function updatePreviewSession(id: string, patch: PreviewUpdate): Promise<PreviewSessionRow | null> {
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return findPreviewSessionById(id);

  const assignments: string[] = [];
  const values: unknown[] = [id];
  for (const [key, value] of entries) {
    values.push(value);
    assignments.push(`${UPDATE_COLUMNS[key as keyof PreviewUpdate]} = $${values.length}`);
  }

  return queryOne<PreviewSessionRow>(
    `UPDATE git_preview_sessions SET ${assignments.join(", ")}, updated_at = now() WHERE id = $1 RETURNING *`,
    values,
  );
}

export async function findPreviewSessionById(id: string): Promise<PreviewSessionRow | null> {
  return queryOne<PreviewSessionRow>("SELECT * FROM git_preview_sessions WHERE id = $1", [id]);
}

/** Log text is bounded in SQL as well as in the sink so a noisy server cannot bloat the row. */
export async function appendPreviewLogs(id: string, text: string, maxChars = 40_000): Promise<void> {
  if (!text) return;
  await query(
    `UPDATE git_preview_sessions
       SET logs = left(coalesce(logs, '') || $2, $3), updated_at = now()
     WHERE id = $1`,
    [id, text, maxChars],
  );
}

export async function countActivePreviewSessions(userId?: string): Promise<number> {
  await expireStalePreviewSessions();
  const result = userId
    ? await queryOne<{ count: string }>(
        `SELECT count(*)::text AS count FROM git_preview_sessions
          WHERE status IN ('creating', 'starting', 'running') AND user_id = $1`,
        [userId],
      )
    : await queryOne<{ count: string }>(
        "SELECT count(*)::text AS count FROM git_preview_sessions WHERE status IN ('creating', 'starting', 'running')",
      );
  return Number(result?.count ?? 0);
}

export async function countUserPreviewCreations(userId: string, since: Date): Promise<number> {
  const result = await queryOne<{ count: string }>(
    "SELECT count(*)::text AS count FROM git_preview_sessions WHERE user_id = $1 AND created_at >= $2",
    [userId, since],
  );
  return Number(result?.count ?? 0);
}
