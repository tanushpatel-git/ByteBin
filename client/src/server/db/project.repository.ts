import "server-only";

import { query, queryOne } from "@/server/db/connect";

export type Project = {
  id: string;
  user_id: string;
  name: string;
  repo_url: string;
};

/** The shape the Library list needs — no owner, since it is always the caller's own repos. */
export type ProjectSummary = {
  id: string;
  name: string;
  repoUrl: string;
  createdAt: Date;
};

const PROJECT_COLUMNS = "id, user_id, name, repo_url";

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
    `SELECT id, name, repo_url AS "repoUrl", created_at AS "createdAt"
       FROM projects
      WHERE user_id = $1
      ORDER BY created_at DESC`,
    [userId],
  );

  return result.rows;
}

/** Records where the Mongo repo lives so the project row is self-sufficient. */
export async function setProjectRepoUrl(projectId: string, repoUrl: string): Promise<void> {
  await query("UPDATE projects SET repo_url = $2, updated_at = now() WHERE id = $1", [projectId, repoUrl]);
}

/**
 * Removes a project. Used to roll back when the Mongo side fails, so a failed create does not leave
 * an orphaned Postgres row with no matching repo.
 */
export async function deleteProject(projectId: string): Promise<void> {
  await query("DELETE FROM projects WHERE id = $1", [projectId]);
}
