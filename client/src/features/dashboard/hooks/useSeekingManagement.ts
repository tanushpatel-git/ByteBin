"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { broadcastQueryInvalidate } from "@/lib/cross-tab/sync";
import { getAcceptedViewers, type ConnectionProfile } from "../api/connections";
import { getRepoAccess, setRepoAccess, type RepoAccessResult } from "../api/repo";

export const seekingViewersQueryKey = ["dashboard", "seeking-viewers"] as const;
export const repoAccessQueryKey = (viewerId: string) => ["dashboard", "repo-access", viewerId] as const;

/**
 * Connected viewers for Seeking Management, plus the mutation that flips one repo's visibility for
 * one viewer. The mutation patches the cached access list in place so the toggle responds instantly,
 * then the next open of that viewer refetches from the server.
 */
export function useSeekingManagement() {
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: seekingViewersQueryKey,
    queryFn: () => getAcceptedViewers(),
  });

  const viewers: ConnectionProfile[] = data && data.success ? data.viewers : [];

  const toggle = useMutation({
    mutationFn: setRepoAccess,
    onSuccess: (result, input) => {
      if (!result.success) return;

      const queryKey = repoAccessQueryKey(input.viewerId);
      queryClient.setQueryData<RepoAccessResult>(queryKey, (current) => {
        if (!current || !current.success) return current;

        return {
          success: true,
          repos: current.repos.map((repo) =>
            repo.id === input.projectId ? { ...repo, allowed: input.allowed } : repo,
          ),
        };
      });
      broadcastQueryInvalidate(queryKey);
    },
  });

  return { viewers, isPending, toggle };
}

/** One connected viewer's per-repo access list. Disabled until a viewer is selected. */
export function useRepoAccess(viewerId: string | null) {
  return useQuery({
    queryKey: repoAccessQueryKey(viewerId ?? ""),
    queryFn: () => getRepoAccess(viewerId as string),
    enabled: Boolean(viewerId),
  });
}
