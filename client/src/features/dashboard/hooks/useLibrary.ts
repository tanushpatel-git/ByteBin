"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getLibrary, type LibraryRepo, type LibraryResult, type LibrarySubFile } from "../api/repo";

export const libraryQueryKey = ["dashboard", "library"] as const;

/**
 * Loads the signed-in user's repos for the Library list, cached by TanStack Query. The list is
 * fetched from our own route — which reads the Postgres `projects` table alone (repo/sub structure and
 * code ids, no Mongo, no code) — rather than derived on the client, so it stays correct across tabs
 * and refreshes.
 *
 * The cache mutators below apply the same optimistic edits whether a repo was just created, had a sub
 * added, or was deleted, so the list never waits on a full refetch to reflect the change.
 */
export function useLibrary() {
  const queryClient = useQueryClient();

  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: libraryQueryKey,
    queryFn: getLibrary,
  });

  const repos: LibraryRepo[] | null = data ? (data.success ? data.repos : []) : null;

  /** Adds a just-created repo to the top of the cache without waiting for another round trip. */
  function addRepo(repo: LibraryRepo) {
    queryClient.setQueryData<LibraryResult>(libraryQueryKey, (current) => {
      if (!current || !current.success) {
        return { success: true, repoCount: 1, repos: [repo] };
      }

      return { ...current, repoCount: current.repoCount + 1, repos: [repo, ...current.repos] };
    });
  }

  /** Appends a sub repo to an existing repo. */
  function addSubToRepo(repoId: string, sub: LibrarySubFile) {
    queryClient.setQueryData<LibraryResult>(libraryQueryKey, (current) => {
      if (!current || !current.success) return current;

      return {
        ...current,
        repos: current.repos.map((repo) =>
          repo.id === repoId ? { ...repo, subFiles: [...repo.subFiles, sub] } : repo,
        ),
      };
    });
  }

  /** Removes a whole repo (and, with it, its subs) from the cache. */
  function removeRepo(repoId: string) {
    queryClient.setQueryData<LibraryResult>(libraryQueryKey, (current) => {
      if (!current || !current.success) return current;

      const repos = current.repos.filter((repo) => repo.id !== repoId);
      return { ...current, repoCount: repos.length, repos };
    });
  }

  /** Removes one sub repo from a repo in the cache. */
  function removeSubFromRepo(repoId: string, subId: string) {
    queryClient.setQueryData<LibraryResult>(libraryQueryKey, (current) => {
      if (!current || !current.success) return current;

      return {
        ...current,
        repos: current.repos.map((repo) =>
          repo.id === repoId
            ? { ...repo, subFiles: repo.subFiles.filter((sub) => sub.id !== subId) }
            : repo,
        ),
      };
    });
  }

  return {
    repos,
    loading: isPending,
    /** True only for a manual/background refetch, so the button can spin without blanking the list. */
    refreshing: isFetching && !isPending,
    refresh: refetch,
    addRepo,
    addSubToRepo,
    removeRepo,
    removeSubFromRepo,
  };
}
