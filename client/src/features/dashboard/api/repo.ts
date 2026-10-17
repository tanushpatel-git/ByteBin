import { apiFetch } from "@/lib/http/api-client";

export type CreateRepoInput = {
  mainFileName: string;
  main_description?: string;
  subFileName?: string;
  sub_description?: string;
};

export type CreateRepoResult =
  | { success: true; message?: string; url?: string; projectId?: string }
  | { success: false; message: string };

export type LibraryRepo = {
  id: string;
  name: string;
  repoUrl: string;
  createdAt: string;
};

export type LibraryResult = { success: true; repoCount: number; repos: LibraryRepo[] } | { success: false; message: string };

/**
 * The signed-in user's repos. Postgres counts the project rows it minted, so the list and the count
 * always agree and neither can be spoofed by the client.
 */
export async function getLibrary(): Promise<LibraryResult> {
  const result = await apiFetch<{ repoCount: number; repos: LibraryRepo[] }>("/api/repo/list");

  return result.success ? { success: true, repoCount: result.repoCount, repos: result.repos } : result;
}

/**
 * Creates a repo through our own `/api/repo/createRepo` route. That route owns both halves of the
 * write: it mints a Postgres project id, hands it to the file service so Mongo stores it alongside
 * the repo, and returns the resulting URL plus the project id.
 *
 * The browser never supplies a `userId` — the route resolves the caller from the access token, so a
 * repo can only ever be created for the signed-in account.
 */
export async function createRepo(input: CreateRepoInput): Promise<CreateRepoResult> {
  const result = await apiFetch<{ message?: string; url?: string; projectId?: string }>(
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
    url: result.url,
    projectId: result.projectId,
  };
}
