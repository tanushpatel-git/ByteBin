"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRepoCode, type RepoCodeResult } from "../api/repo";

export const repoCodeQueryKey = (projectId: string) => ["dashboard", "repo-code", projectId] as const;

/**
 * Loads one repo's code (main files plus every sub repo's files) for the code viewer, cached by
 * TanStack Query under the project id. The client never touches Mongo directly — our own route
 * authorizes the caller against the Postgres row and then reads the cache or the file service.
 *
 * `reload` deliberately goes past the route's Redis cache (a raw `byte push` cannot invalidate it),
 * so the viewer's Reload button always shows the truth after an outside push.
 */
export function useRepoCode(projectId: string) {
  const queryClient = useQueryClient();
  const [reloading, setReloading] = useState(false);

  const { data, isPending, isError, error } = useQuery({
    queryKey: repoCodeQueryKey(projectId),
    queryFn: () => getRepoCode(projectId),
    enabled: Boolean(projectId),
  });

  const result: RepoCodeResult | null = data ?? null;

  /**
   * Reloads past the route's Redis cache and swaps the result into the query cache. Returns it too,
   * so the viewer's button can toast the outcome instead of leaving the user guessing.
   */
  async function reload(): Promise<RepoCodeResult> {
    if (reloading) return { success: false, message: "Already reloading" };
    setReloading(true);
    try {
      const fresh = await getRepoCode(projectId, true);
      queryClient.setQueryData<RepoCodeResult>(repoCodeQueryKey(projectId), fresh);
      return fresh;
    } finally {
      setReloading(false);
    }
  }

  return {
    repo: result ? (result.success ? result.repo : null) : null,
    loading: isPending,
    /** True only while the explicit Reload is in flight, so it can spin without blanking the pane. */
    reloading,
    error: isError
      ? error instanceof Error
        ? error.message
        : "Could not load repo code"
      : result && !result.success
        ? result.message
        : null,
    reload,
  };
}
