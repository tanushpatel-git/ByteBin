import "server-only";

import { queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

/** One of the owner's repos plus whether a given connected viewer may see it. */
export type RepoAccessSummary = {
  id: string;
  name: string;
  titleCode: string;
  allowed: boolean;
};

export type RepoAccessView = {
  /** True when the viewer has an accepted connection to the owner. */
  connected: boolean;
  repos: RepoAccessSummary[];
};

/**
 * Every repo `ownerId` owns, paired with the visibility override for `viewerId`, plus whether the
 * viewer is connected at all. The connection check and the repo read are one query, so the route can
 * reject a non-connection without a separate lookup. A repo with no override row is visible, so
 * `COALESCE(ra.allowed, true)` is the source of truth for the toggle.
 */
export async function getRepoAccessForViewer(ownerId: string, viewerId: string): Promise<RepoAccessView> {
  if (!isValidUuid(ownerId) || !isValidUuid(viewerId)) return { connected: false, repos: [] };

  const row = await queryOne<{ connected: boolean; repos: RepoAccessSummary[] | null }>(
    `SELECT EXISTS (
              SELECT 1 FROM connection_requests cr
               WHERE cr.from_user_id = $2
                 AND cr.to_user_id = $1
                 AND cr.status = 'accepted'
            ) AS connected,
            COALESCE((
              SELECT json_agg(
                       json_build_object(
                         'id', p.id,
                         'name', p.name,
                         'titleCode', p.title_code,
                         'allowed', COALESCE(ra.allowed, true)
                       )
                       ORDER BY p.created_at DESC
                     )
                FROM projects p
                LEFT JOIN repo_access ra
                       ON ra.project_id = p.id AND ra.viewer_id = $2
               WHERE p.user_id = $1
            ), '[]'::json) AS repos`,
    [ownerId, viewerId],
  );

  return {
    connected: Boolean(row?.connected),
    repos: row?.repos ?? [],
  };
}

/**
 * Sets whether `viewerId` may see one of `ownerId`'s repos. The ownership and accepted-connection
 * checks are part of the insert, so the caller gets both answers in one round trip: `connected`
 * says whether the viewer may be managed at all, `updated` says whether the repo was written.
 */
export async function setProjectAccess(
  ownerId: string,
  viewerId: string,
  projectId: string,
  allowed: boolean,
): Promise<{ connected: boolean; updated: boolean }> {
  if (!isValidUuid(ownerId) || !isValidUuid(viewerId)) {
    return { connected: false, updated: false };
  }

  const safeProjectId = isValidUuid(projectId) ? projectId : "00000000-0000-0000-0000-000000000000";

  const row = await queryOne<{ connected: boolean; updated: boolean }>(
    `WITH connection AS (
       SELECT 1
         FROM connection_requests
        WHERE from_user_id = $2
          AND to_user_id = $4
          AND status = 'accepted'
     ), upserted AS (
       INSERT INTO repo_access (project_id, viewer_id, allowed)
       SELECT p.id, $2, $3
         FROM projects p
        WHERE p.id = $1
          AND p.user_id = $4
          AND EXISTS (SELECT 1 FROM connection)
       ON CONFLICT (project_id, viewer_id)
       DO UPDATE SET allowed = EXCLUDED.allowed, updated_at = now()
       RETURNING project_id
     )
     SELECT EXISTS (SELECT 1 FROM connection) AS connected,
            EXISTS (SELECT 1 FROM upserted) AS updated`,
    [safeProjectId, viewerId, allowed, ownerId],
  );

  return { connected: Boolean(row?.connected), updated: Boolean(row?.updated) };
}
