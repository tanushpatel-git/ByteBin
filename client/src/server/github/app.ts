import "server-only";

import { createHmac, createSign, randomBytes, timingSafeEqual } from "node:crypto";
import { query, queryOne } from "@/server/db/connect";
import { serverEnv } from "@/lib/env";

type Installation = { id: string; installation_id: string };
type GitHubRepo = {
  id: number; full_name: string; name: string; private: boolean;
  default_branch: string; description: string | null; language: string | null;
  html_url: string; clone_url: string; owner: { login: string };
};

class GitHubApiError extends Error {
  constructor(readonly status: number) {
    super(`GitHub API request failed (${status})`);
  }
}

function config() {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!appId || !privateKey) throw new Error("GitHub App is not configured");
  return { appId, privateKey };
}

export function createInstallState(userId: string): string {
  const secret = serverEnv.JWT_SECRET;
  const payload = Buffer.from(JSON.stringify({ userId, nonce: randomBytes(16).toString("hex"), exp: Date.now() + 10 * 60_000 })).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
}

export function verifyInstallState(state: string | null): string | null {
  if (!state) return null;
  const [payload, signature] = state.split(".");
  if (!payload || !signature) return null;
  const expected = createHmac("sha256", serverEnv.JWT_SECRET).update(payload).digest();
  let received: Buffer;
  try { received = Buffer.from(signature, "base64url"); } catch { return null; }
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof value.userId === "string" && value.exp > Date.now() ? value.userId : null;
  } catch { return null; }
}

async function appJwt(): Promise<string> {
  const { appId, privateKey } = config();
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ iat: now - 60, exp: now + 9 * 60, iss: appId })).toString("base64url");
  const unsigned = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  return `${unsigned}.${signer.sign(privateKey).toString("base64url")}`;
}

async function github<T>(path: string, token: string, method = "GET"): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ByteBin" },
    cache: "no-store",
  });
  if (!response.ok) throw new GitHubApiError(response.status);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function saveInstallation(userId: string, installationId: string): Promise<void> {
  const installation = await github<{ id: number; account: { login: string; id: number; type: string } }>(`/app/installations/${installationId}`, await appJwt());
  await query(
    `INSERT INTO github_installations (user_id, installation_id, account_login, account_id, account_type)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, installation_id) DO UPDATE SET account_login = EXCLUDED.account_login,
       account_id = EXCLUDED.account_id, account_type = EXCLUDED.account_type, updated_at = now()`,
    [userId, installation.id, installation.account.login, installation.account.id, installation.account.type],
  );
}

export async function disconnectUserInstallations(userId: string): Promise<void> {
  const { rows } = await query<Installation>(
    "SELECT id, installation_id FROM github_installations WHERE user_id = $1",
    [userId],
  );
  const jwt = await appJwt();
  for (const installation of rows) {
    try {
      await github<unknown>(`/app/installations/${encodeURIComponent(installation.installation_id)}`, jwt, "DELETE");
    } catch (error) {
      // If the user already removed the app directly in GitHub, finish clearing ByteBin's stale link.
      if (!(error instanceof GitHubApiError) || error.status !== 404) throw error;
    }
    await query(
      "DELETE FROM github_installations WHERE id = $1 AND user_id = $2",
      [installation.id, userId],
    );
  }
}

async function installationToken(installationId: string): Promise<string> {
  const result = await github<{ token: string }>(`/app/installations/${installationId}/access_tokens`, await appJwt(), "POST");
  return result.token;
}

export async function listUserRepositories(userId: string) {
  const installations = await query<Installation>("SELECT id, installation_id FROM github_installations WHERE user_id = $1 ORDER BY account_login", [userId]);
  const all: Array<GitHubRepo & { installation_id: string }> = [];
  for (const installation of installations.rows) {
    try {
      const token = await installationToken(installation.installation_id);
      for (let page = 1; ; page++) {
        const response = await github<{ repositories: GitHubRepo[] }>(`/installation/repositories?per_page=100&page=${page}`, token);
        const slice = response.repositories.slice(0, 100);
        all.push(...slice.map((repo) => ({ ...repo, installation_id: installation.id })));
        if (slice.length < 100) break;
      }
    } catch (error) {
      // GitHub revokes an installation token when the app is uninstalled. Drop that stale record so
      // a later fresh installation can still be listed instead of failing on the removed one.
      if (error instanceof GitHubApiError && error.status === 404) {
        await query("DELETE FROM github_installations WHERE id = $1 AND user_id = $2", [installation.id, userId]);
        continue;
      }
      throw error;
    }
  }
  for (const repo of all) {
    await query(
      `INSERT INTO github_repos (installation_id, repo_id, full_name, owner, name, private, default_branch, description, language, html_url, clone_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (installation_id, repo_id) DO UPDATE SET full_name = EXCLUDED.full_name, owner = EXCLUDED.owner,
       name = EXCLUDED.name, private = EXCLUDED.private, default_branch = EXCLUDED.default_branch,
       description = EXCLUDED.description, language = EXCLUDED.language, html_url = EXCLUDED.html_url,
       clone_url = EXCLUDED.clone_url, updated_at = now()`,
      [repo.installation_id, repo.id, repo.full_name, repo.owner.login, repo.name, repo.private, repo.default_branch || "main", repo.description, repo.language, repo.html_url, repo.clone_url],
    );
  }
  const { rows } = await query(
    `SELECT r.id, r.repo_id AS "githubId", r.full_name, r.owner, r.name, r.private, r.default_branch,
      r.description, r.language, r.html_url, i.account_login
     FROM github_repos r JOIN github_installations i ON i.id = r.installation_id
     WHERE i.user_id = $1 ORDER BY r.full_name`, [userId]);
  return rows;
}

export async function hasInstallations(userId: string) {
  const result = await queryOne<{ connected: boolean }>("SELECT EXISTS(SELECT 1 FROM github_installations WHERE user_id = $1) AS connected", [userId]);
  return result?.connected ?? false;
}

export async function getAuthorizedRepo(userId: string, repoId: string) {
  return queryOne<AuthorizedRepoRow>(
    `SELECT r.*, i.installation_id AS github_installation_id FROM github_repos r
      JOIN github_installations i ON i.id = r.installation_id
      WHERE i.user_id = $1 AND r.id = $2`, [userId, repoId]);
}

export async function getInstallationToken(installationId: string) {
  return installationToken(installationId);
}

export async function githubRequest<T>(path: string, token: string): Promise<T> {
  return github<T>(path, token);
}

export async function loadRepositoryTree(userId: string, repoKey: string, branch?: string) {
  const repo = await getAuthorizedRepo(userId, repoKey);
  if (!repo) return null;
  const token = await installationToken(repo.github_installation_id);
  const ref = branch || repo.default_branch;
  type TreeEntry = { path: string; type: string; sha: string; size?: number };
  const tree = await github<{ tree: TreeEntry[]; truncated?: boolean }>(
    `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/trees/${encodeURIComponent(ref)}?recursive=1`, token);
  if (!tree.truncated) {
    return { repo, files: tree.tree.filter((entry) => entry.type === "blob").map(({ path, sha, size }) => ({ path, sha, size })) };
  }

  // GitHub truncates recursive tree responses for very large repositories. Walk each directory
  // tree separately in that case so the UI still receives every file instead of a partial prefix.
  const files: TreeEntry[] = [];
  const pending: Array<{ sha: string; path: string }> = [{ sha: ref, path: "" }];
  while (pending.length) {
    const currentBatch = pending.splice(0, 20);
    const results = await Promise.all(currentBatch.map(async (directory) => {
      const response = await github<{ tree: TreeEntry[] }>(
        `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/trees/${encodeURIComponent(directory.sha)}`, token);
      return response.tree.map((entry) => ({
        ...entry,
        path: directory.path ? `${directory.path}/${entry.path}` : entry.path,
      }));
    }));
    for (const entries of results) {
      for (const entry of entries) {
        if (entry.type === "tree") pending.push({ sha: entry.sha, path: entry.path });
        else if (entry.type === "blob") files.push(entry);
      }
    }
  }
  return { repo, files: files.map(({ path, sha, size }) => ({ path, sha, size })) };
}

export async function readRepositoryFile(userId: string, repoKey: string, path: string, branch?: string) {
  const repo = await getAuthorizedRepo(userId, repoKey);
  if (!repo) return null;
  const token = await installationToken(repo.github_installation_id);
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const file = await github<{ content: string; encoding: string; size: number }>(
    `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/contents/${encodedPath}?ref=${encodeURIComponent(branch || repo.default_branch)}`, token);
  if (file.encoding !== "base64" || file.size > 1_000_000) throw new Error("This file cannot be previewed (binary or larger than 1 MB)");
  return Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
}

type GitHubCommitListItem = {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; email?: string; date: string } | null };
  author: { login: string } | null;
};

type GitHubCommitDetail = GitHubCommitListItem & {
  files?: Array<{
    filename: string;
    additions?: number;
    deletions?: number;
    patch?: string;
  }>;
};

export type RepositoryCommit = {
  sha: string;
  shortSha: string;
  message: string;
  headline: string;
  description: string;
  authorName: string;
  authorLogin: string | null;
  date: string;
  url: string;
  files: string[];
};

/** Git commit messages can be long; the model only needs the first paragraph plus any trailers. */
const MAX_COMMIT_MESSAGE_CHARS = 2000;

function normalizeCommit(commit: GitHubCommitListItem): RepositoryCommit {
  const message = (commit.commit.message || "").slice(0, MAX_COMMIT_MESSAGE_CHARS);
  const [firstLine, ...rest] = message.split("\n");
  return {
    sha: commit.sha,
    shortSha: commit.sha.slice(0, 7),
    message,
    headline: firstLine?.trim() || "(no message)",
    description: rest.join("\n").trim(),
    authorName: commit.commit.author?.name || commit.author?.login || "Unknown",
    authorLogin: commit.author?.login ?? null,
    date: commit.commit.author?.date || "",
    url: commit.html_url,
    files: [],
  };
}

export type AuthorizedRepoRow = {
  id: string;
  installation_id: string;
  github_installation_id: string;
  repo_id: number;
  full_name: string;
  owner: string;
  name: string;
  private: boolean;
  default_branch: string;
  description: string | null;
  language: string | null;
  html_url: string;
  clone_url: string;
};

/**
 * Reads a repository's commit history through the GitHub App installation. The history is the
 * corpus the commit finder searches; it is fetched separately for each question because the user
 * may ask about a branch other than the default one.
 */
export async function listRepositoryCommits(
  userId: string,
  repoKey: string,
  options: { branch?: string; perPage?: number; maxPages?: number } = {},
): Promise<{ repo: AuthorizedRepoRow; branch: string; commits: RepositoryCommit[]; truncated: boolean } | null> {
  const repo = (await getAuthorizedRepo(userId, repoKey)) as AuthorizedRepoRow | null;
  if (!repo) return null;

  const token = await installationToken(repo.github_installation_id);
  const branch = options.branch || repo.default_branch;
  const perPage = Math.min(Math.max(options.perPage ?? 100, 1), 100);
  const maxPages = Math.min(Math.max(options.maxPages ?? 3, 1), 10);
  const commits: RepositoryCommit[] = [];
  let truncated = false;

  for (let page = 1; page <= maxPages; page++) {
    const batch = await github<GitHubCommitListItem[]>(
      `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/commits?sha=${encodeURIComponent(branch)}&per_page=${perPage}&page=${page}`,
      token,
    );
    if (!Array.isArray(batch) || batch.length === 0) break;
    commits.push(...batch.map(normalizeCommit));
    if (batch.length < perPage) break;
    if (page === maxPages) truncated = true;
  }

  return { repo, branch, commits, truncated };
}

export type CommitEnrichment = {
  files: string[];
  diffSummary: string;
};

const MAX_DIFF_FILES = 5;
const MAX_DIFF_CHARS = 700;
const MAX_DIFF_LINES_PER_FILE = 4;
const MAX_DIFF_LINE_CHARS = 120;

/**
 * The commits list endpoint does not include changed files. Files and a bounded diff summary make a
 * "where/how was this implemented" answer much more useful, so a bounded set of likely commits is
 * enriched with a detail request each. Failures are treated as "not available".
 */
function summarizeDiff(files: NonNullable<GitHubCommitDetail["files"]>): string {
  const parts: string[] = [];
  let remaining = MAX_DIFF_CHARS;

  for (const file of files.slice(0, MAX_DIFF_FILES)) {
    let part = `${file.filename} (+${file.additions ?? 0}/-${file.deletions ?? 0})`;
    if (file.patch) {
      const lines = file.patch
        .split("\n")
        .filter((line) => (line.startsWith("+") || line.startsWith("-")) && !line.startsWith("+++") && !line.startsWith("---"))
        .slice(0, MAX_DIFF_LINES_PER_FILE)
        .map((line) => line.slice(0, MAX_DIFF_LINE_CHARS));
      if (lines.length > 0) part += `: ${lines.join(" | ")}`;
    }
    if (part.length > remaining) part = part.slice(0, remaining);
    if (!part) break;
    parts.push(part);
    remaining -= part.length + 2;
    if (remaining <= 0) break;
  }

  return parts.join("; ").slice(0, MAX_DIFF_CHARS);
}

export async function loadCommitDetails(
  userId: string,
  repoKey: string,
  shas: string[],
): Promise<Record<string, CommitEnrichment>> {
  const repo = await getAuthorizedRepo(userId, repoKey);
  if (!repo) return {};

  const token = await installationToken(repo.github_installation_id);
  const detailsBySha: Record<string, CommitEnrichment> = {};
  const unique = [...new Set(shas)].slice(0, 20);

  for (let i = 0; i < unique.length; i += 5) {
    await Promise.all(unique.slice(i, i + 5).map(async (sha) => {
      try {
        const detail = await github<GitHubCommitDetail>(
          `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/commits/${encodeURIComponent(sha)}`,
          token,
        );
        const files = (detail.files || []).map((file) => file.filename).slice(0, 40);
        detailsBySha[sha] = { files, diffSummary: summarizeDiff(detail.files || []) };
      } catch {
        detailsBySha[sha] = { files: [], diffSummary: "" };
      }
    }));
  }

  return detailsBySha;
}

export async function loadCommitFiles(
  userId: string,
  repoKey: string,
  shas: string[],
): Promise<Record<string, string[]>> {
  const details = await loadCommitDetails(userId, repoKey, shas);
  return Object.fromEntries(Object.entries(details).map(([sha, detail]) => [sha, detail.files]));
}
