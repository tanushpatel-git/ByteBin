import "server-only";

import { query, queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

export type Project = {
  id: string;
  user_id: string;
  name: string;
  repo_url: string;
  title_code: string;
  /** Sub repo names currently inside the main repo, or null when there are none. */
  sub_repo: string[] | null;
};

/** The shape the Library list needs. `ownerId`/`ownerName` identify whose collection a row belongs to. */
export type ProjectSummary = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerMerchantCode: string;
  name: string;
  repoUrl: string;
  titleCode: string;
  subRepo: string[] | null;
  createdAt: Date;
};

const PROJECT_COLUMNS = "id, user_id, name, repo_url, title_code, sub_repo";

/**
 * Creates the Postgres side of a repo. The returned `id` is handed to the file service so the Mongo
 * document carries the same key — the project is the anchor that links the two stores.
 */
export async function createProject(userId: string, name: string): Promise<Project> {
  const project = await queryOne<Project>(
    `INSERT INTO projects (user_id, name) VALUES ($1, $2) RETURNING ${PROJECT_COLUMNS}`,
    [userId, name],
  );

  if (!project) throw new Error("Creating a project returned no row");

  return project;
}

/** Every repo the user owns, newest first — the Library list. */
export async function listProjectsForUser(userId: string): Promise<ProjectSummary[]> {
  const result = await query<ProjectSummary>(
    `SELECT p.id,
            p.user_id AS "ownerId",
            u.name AS "ownerName",
            u.merchant_code AS "ownerMerchantCode",
            p.name,
            p.repo_url AS "repoUrl",
            p.title_code AS "titleCode",
            p.sub_repo AS "subRepo",
            p.created_at AS "createdAt"
       FROM projects p
       JOIN users u ON u.id = p.user_id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC`,
    [userId],
  );

  return result.rows;
}

/**
 * Every repo the viewer may see: their own plus the repos of accounts that have accepted a
 * connection request from them. Shared repos are read-only for the viewer, and the owner can hide
 * any of them from a specific connection through `repo_access`.
 *
 * The connection and visibility checks are folded into the same query as the repo read, so opening
 * the Library is one round trip rather than an owner lookup followed by a project lookup.
 */
export async function listLibraryProjectsForUser(userId: string): Promise<ProjectSummary[]> {
  if (!isValidUuid(userId)) return [];

  const result = await query<ProjectSummary>(
    `SELECT p.id,
            p.user_id AS "ownerId",
            u.name AS "ownerName",
            u.merchant_code AS "ownerMerchantCode",
            p.name,
            p.repo_url AS "repoUrl",
            p.title_code AS "titleCode",
            p.sub_repo AS "subRepo",
            p.created_at AS "createdAt"
       FROM projects p
       JOIN users u ON u.id = p.user_id
      WHERE (
        p.user_id = $1
        OR (
          EXISTS (
            SELECT 1 FROM connection_requests cr
             WHERE cr.from_user_id = $1
               AND cr.to_user_id = p.user_id
               AND cr.status = 'accepted'
          )
          AND NOT EXISTS (
            SELECT 1 FROM repo_access ra
             WHERE ra.project_id = p.id
               AND ra.viewer_id = $1
               AND ra.allowed = false
          )
        )
      )
      ORDER BY p.user_id = $1 DESC, p.created_at DESC`,
    [userId],
  );

  return result.rows;
}

/**
 * One project by id, readable by its owner or by an account with an accepted connection to that
 * owner. Used for viewing code only; mutation routes keep using the owner-scoped lookup.
 *
 * Ownership, connection and per-repo visibility are all decided by the one query, so the code
 * viewer never needs a follow-up authorization read.
 */
export async function findProjectByIdForViewer(userId: string, projectId: string): Promise<Project | null> {
  if (!isValidUuid(userId) || !isValidUuid(projectId)) return null;

  return queryOne<Project>(
    `SELECT ${PROJECT_COLUMNS}
       FROM projects p
      WHERE p.id = $2
        AND (
          p.user_id = $1
          OR (
            EXISTS (
              SELECT 1 FROM connection_requests cr
               WHERE cr.from_user_id = $1
                 AND cr.to_user_id = p.user_id
                 AND cr.status = 'accepted'
            )
            AND NOT EXISTS (
              SELECT 1 FROM repo_access ra
               WHERE ra.project_id = p.id
                 AND ra.viewer_id = $1
                 AND ra.allowed = false
            )
          )
        )`,
    [userId, projectId],
  );
}

/**
 * Records where the Mongo repo lives and the code id the user was given, so the project row is
 * self-sufficient. `titleCode` falls back to the repo URL when the file service did not return one.
 */
export async function setProjectRepoUrl(projectId: string, repoUrl: string, titleCode?: string): Promise<void> {
  await query(
    "UPDATE projects SET repo_url = $2, title_code = COALESCE($3, title_code), updated_at = now() WHERE id = $1",
    [projectId, repoUrl, titleCode ?? null],
  );
}

/**
 * Finds the project that owns a given main repo name for a user. A sub repo attaches to this row
 * instead of minting a new project, so a main repo always maps to exactly one Postgres row.
 */
export async function findProjectByUserAndName(userId: string, name: string): Promise<Project | null> {
  return await queryOne<Project>(
    `SELECT ${PROJECT_COLUMNS} FROM projects
      WHERE user_id = $1 AND name = $2
      ORDER BY created_at ASC
      LIMIT 1`,
    [userId, name],
  );
}

/**
 * One project by id, scoped to its owner. Used to authorize a repo before reading its code from Mongo,
 * so a caller can only ever open a repo that belongs to them.
 */
export async function findProjectByIdForUser(userId: string, projectId: string): Promise<Project | null> {
  return await queryOne<Project>(
    `SELECT ${PROJECT_COLUMNS} FROM projects WHERE id = $1 AND user_id = $2`,
    [projectId, userId],
  );
}

/**
 * Removes a project. Used to roll back when the Mongo side fails, so a failed create does not leave
 * an orphaned Postgres row with no matching repo.
 */
export async function deleteProject(projectId: string): Promise<void> {
  await query("DELETE FROM projects WHERE id = $1", [projectId]);
}

/**
 * Removes every project row for a user's main repo name. Deleting the Mongo document removes its subs
 * with it, so this clears the (normally single) Postgres row and any duplicate left by older creates.
 */
export async function deleteProjectsByUserAndName(userId: string, name: string): Promise<void> {
  await query("DELETE FROM projects WHERE user_id = $1 AND name = $2", [userId, name]);
}

/**
 * Records a sub repo name on the main repo's row. The `NOT (... = ANY(...))` guard makes it
 * idempotent, so re-creating a sub that already exists (or a retried request) cannot duplicate the
 * entry. A sub added to a main repo keeps the row's own `title_code`/`repo_url` untouched — those
 * describe the main repo, whose code id must stay stable for `byte push`.
 */
export async function appendProjectSubRepo(userId: string, name: string, subName: string): Promise<void> {
  await query(
    `UPDATE projects
        SET sub_repo = array_append(COALESCE(sub_repo, ARRAY[]::text[]), $3),
            updated_at = now()
      WHERE user_id = $1 AND name = $2
        AND NOT ($3 = ANY(COALESCE(sub_repo, ARRAY[]::text[])))`,
    [userId, name, subName],
  );
}

/**
 * Drops one sub repo name from the main repo's row. `NULLIF(..., '{}')` collapses an emptied array
 * back to `NULL`, so "no subs" is represented one way whether it was never populated or fully drained.
 */
export async function removeProjectSubRepo(userId: string, name: string, subName: string): Promise<void> {
  await query(
    `UPDATE projects
        SET sub_repo = NULLIF(array_remove(COALESCE(sub_repo, ARRAY[]::text[]), $3), ARRAY[]::text[]),
            updated_at = now()
      WHERE user_id = $1 AND name = $2`,
    [userId, name, subName],
  );
}

/**
 * Sets the row's sub list to exactly `subs` (or `NULL` when empty), used to reconcile Postgres with
 * Mongo on list. Mongo owns repo content, so when the two disagree about which subs exist, Mongo wins.
 */
export async function syncProjectSubRepos(userId: string, name: string, subs: string[]): Promise<void> {
  await query(
    "UPDATE projects SET sub_repo = $3::text[], updated_at = now() WHERE user_id = $1 AND name = $2",
    [userId, name, subs.length > 0 ? subs : null],
  );
}
