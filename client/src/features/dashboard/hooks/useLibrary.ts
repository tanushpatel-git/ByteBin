"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getLibrary, type LibraryRepo, type LibraryResult } from "../api/repo";

const libraryQueryKey = ["dashboard", "library"] as const;

/**
 * Loads the signed-in user's repos for the Library list, cached by TanStack Query. The list is
 * fetched from our own route — which reads the Postgres `projects` table — rather than derived on
 * the client, so it stays correct across tabs and refreshes.
 */
export function useLibrary() {
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery({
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

  return { repos, loading: isPending, addRepo };
}
