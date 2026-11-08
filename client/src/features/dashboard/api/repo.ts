import { apiFetch, type ApiResponse } from "@/lib/http/api-client";

export type CreateRepoInput = {
  mainFileName: string;
  main_description?: string;
  subFileName?: string;
  sub_description?: string;
};

export type CreateRepoResult =
  { success: true; message?: string; titleCode?: string; url?: string; projectId?: string } | { success: false; message: string };

export type DeleteRepoInput = {
  mainFileName: string;
  /** Omit to delete the whole repo; set to delete a single sub repo inside it. */
  subFileName?: string;
};

export type DeleteRepoResult = { success: true; message?: string } | { success: false; message: string };

/** A sub repo inside a repo, with its own code id. Code contents are not part of this view. */
export type LibrarySubFile = {
  id: string;
  name: string;
  path: string;
  description: string;
  /** The code id for this sub, e.g. `Bytebin/project-alpha/src`. */
  codeId: string;
  /** True if this sub has at least one file pushed. */
  hasCode?: boolean;
};

export type LibraryRepo = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerMerchantCode: string;
  name: string;
  /** The shareable code id, e.g. `Bytebin/project-alpha` — what `byte push` asks for. */
  codeId: string;
  repoUrl: string;
  /** True if the main repo has at least one file pushed. */
  hasCode?: boolean;
  subFiles: LibrarySubFile[];
  createdAt: string;
  updatedAt: string;
};

export type LibraryResult = { success: true; repoCount: number; repos: LibraryRepo[] } | { success: false; message: string };

/** A sub repo's code, shown as its own group in the code viewer. */
export type RepoCodeSubFile = {
  name: string;
  codeId: string;
  files: Record<string, string> | null;
  /** The AI-generated commit message from that sub repo's last push, if any. */
  commitMessage?: string | null;
  /** The AI-generated PR description from that sub repo's last push, if any. */
  prDescription?: string | null;
};

/** The whole repo's code: the main repo's files plus each sub repo's files. */
export type RepoCode = {
  id: string;
  name: string;
  codeId: string;
  files: Record<string, string> | null;
  /** The AI-generated commit message from the main repo's last push, if any. */
  commitMessage?: string | null;
  /** The AI-generated PR description from the main repo's last push, if any. */
  prDescription?: string | null;
  subFiles: RepoCodeSubFile[];
};

export type RepoCodeResult = { success: true; repo: RepoCode } | { success: false; message: string };

export type PushRepoCodeInput = {
  /** Omit to push the main repo's files; set to push one sub repo's files. */
  subFileName?: string;
  files: Record<string, string>;
};

export type PushRepoCodeResult =
  | { success: true; message: string; commitMessage?: string; prDescription?: string; fileCount?: number }
  | { success: false; message: string };

/**
 * The signed-in user's repos, read from Postgres alone. Postgres owns the list and the code ids it
 * minted, plus each repo's sub list — so the list and the count always agree and neither can be
 * spoofed by the client. The pushed code (held in Mongo) is deliberately not fetched here.
 */
export async function getLibrary(fresh = false): Promise<LibraryResult> {
  // `fresh` skips the route's Redis cache, so an explicit Refresh always reflects the origin.
  const result = await apiFetch<{ repoCount: number; repos: LibraryRepo[] }>(`/api/repo/list${fresh ? "?fresh=1" : ""}`);

  return result.success ? { success: true, repoCount: result.repoCount, repos: result.repos } : result;
}

/** One of the owner's repos plus whether a specific connected viewer is allowed to see it. */
export type RepoAccessEntry = {
  id: string;
  name: string;
  titleCode: string;
  allowed: boolean;
};

export type RepoAccessResult = { success: true; repos: RepoAccessEntry[] } | { success: false; message: string };

/**
 * The signed-in owner's repos with the visibility override for one connected viewer, used by Seeking
 * Management. The route verifies the viewer is actually connected to the caller.
 */
export async function getRepoAccess(viewerId: string): Promise<RepoAccessResult> {
  const result = await apiFetch<{ repos: RepoAccessEntry[] }>(
    `/api/repo/access?viewerId=${encodeURIComponent(viewerId)}`,
  );

  return result.success ? { success: true, repos: result.repos } : result;
}

/** Turns one repo's visibility on or off for a connected viewer. */
export async function setRepoAccess(input: {
  viewerId: string;
  projectId: string;
  allowed: boolean;
}): Promise<ApiResponse<{ projectId: string; allowed: boolean }>> {
  return apiFetch<{ projectId: string; allowed: boolean }>("/api/repo/access", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

/**
 * The full code for one repo (main + subs), fetched from our own route which authorizes the caller
 * against the Postgres row before reading the document from Mongo. Used by the code viewer page.
 */
export async function getRepoCode(projectId: string, fresh = false): Promise<RepoCodeResult> {
  // `fresh` skips the route's Redis cache — what the viewer's Reload button sends after an outside
  // (CLI) push, which cannot invalidate the key for us.
  const suffix = fresh ? "?fresh=1" : "";
  const result = await apiFetch<{ repo: RepoCode }>(`/api/repo/${encodeURIComponent(projectId)}${suffix}`);

  return result.success ? { success: true, repo: result.repo } : result;
}

/**
 * Pushes edited files for one repo (or one sub repo) through our own route. That route checks the
 * caller owns the repo, then relays to the push pipeline, which regenerates the commit message/PR
 * description and writes the files into Mongo.
 */
export async function pushRepoCode(projectId: string, input: PushRepoCodeInput): Promise<PushRepoCodeResult> {
  const result = await apiFetch<{
    message?: string;
    push?: { commitMessage?: string; prDescription?: string; fileCount?: number } | null;
  }>(`/api/repo/${encodeURIComponent(projectId)}/push`, {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!result.success) return { success: false, message: result.message };

  return {
    success: true,
    message: result.message ?? "Code pushed successfully",
    commitMessage: result.push?.commitMessage,
    prDescription: result.push?.prDescription,
    fileCount: result.push?.fileCount,
  };
}

/**
 * Creates a repo through our own `/api/repo/createRepo` route. That route owns both halves of the
 * write: it mints a Postgres project id, hands it to the file service so Mongo stores it alongside
 * the repo, and returns the resulting code id plus the project id.
 *
 * The browser never supplies a `userId` — the route resolves the caller from the access token, so a
 * repo can only ever be created for the signed-in account.
 */
export async function createRepo(input: CreateRepoInput): Promise<CreateRepoResult> {
  const result = await apiFetch<{ message?: string; titleCode?: string; url?: string; projectId?: string }>("/api/repo/createRepo", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!result.success) return { success: false, message: result.message };

  return {
    success: true,
    message: result.message,
    titleCode: result.titleCode,
    url: result.url,
    projectId: result.projectId,
  };
}

/**
 * Deletes a repo (or a single sub repo inside it) through our own route, which removes the Mongo
 * document — or just the sub — and, for a whole repo, its Postgres project row.
 */
export async function deleteRepo(input: DeleteRepoInput): Promise<DeleteRepoResult> {
  const result = await apiFetch<{ message?: string }>("/api/repo/deleteRepo", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return result.success ? { success: true, message: result.message } : result;
}
