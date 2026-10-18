"use client";

import { useQuery } from "@tanstack/react-query";
import { getRepoCode, type RepoCodeResult } from "../api/repo";

export const repoCodeQueryKey = (projectId: string) => ["dashboard", "repo-code", projectId] as const;

/**
 * Loads one repo's code (main files plus every sub repo's files) for the code viewer, cached by
 * TanStack Query under the project id. The client never touches Mongo directly — our own route
 * authorizes the caller against the Postgres row and then reads the document from the file service.
 */
export function useRepoCode(projectId: string) {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: repoCodeQueryKey(projectId),
    queryFn: () => getRepoCode(projectId),
    enabled: Boolean(projectId),
  });

  const result: RepoCodeResult | null = data ?? null;

  return {
    repo: result ? (result.success ? result.repo : null) : null,
    loading: isPending,
    error: isError ? (error instanceof Error ? error.message : "Could not load repo code") : result && !result.success ? result.message : null,
    reload: refetch,
  };
}
