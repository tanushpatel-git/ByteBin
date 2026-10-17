import { apiFetch } from "@/lib/http/api-client";

export type CreateRepoInput = {
  mainFileName: string;
  main_description?: string;
  subFileName?: string;
  sub_description?: string;
};

export type CreateRepoResult =
  | { success: true; message?: string; titleCode?: string; url?: string; projectId?: string }
  | { success: false; message: string };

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

/**
 * The signed-in user's repos, read from Postgres alone. Postgres owns the list and the code ids it
 * minted, plus each repo's sub list — so the list and the count always agree and neither can be
 * spoofed by the client. The pushed code (held in Mongo) is deliberately not fetched here.
 */
export async function getLibrary(): Promise<LibraryResult> {
  const result = await apiFetch<{ repoCount: number; repos: LibraryRepo[] }>("/api/repo/list");

  return result.success ? { success: true, repoCount: result.repoCount, repos: result.repos } : result;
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
  const result = await apiFetch<{ message?: string; titleCode?: string; url?: string; projectId?: string }>(
    "/api/repo/createRepo",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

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
