"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { broadcastQueryInvalidate } from "@/lib/cross-tab/sync";
import { pushRepoCode, type PushRepoCodeInput, type PushRepoCodeResult } from "../api/repo";
import { repoCodeQueryKey } from "./useRepoCode";

/**
 * Pushes edited files for a repo through our route (which checks ownership, then relays to the push
 * pipeline). On success the repo's code query is invalidated so the viewer reloads the stored files
 * (and their new commit message/PR description) instead of trusting the optimistic in-memory edits.
 */
export function usePushRepoCode(projectId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation<PushRepoCodeResult, Error, PushRepoCodeInput>({
    mutationFn: (input) => pushRepoCode(projectId, input),
    onSuccess: (result) => {
      if (!result.success) return;
      const queryKey = repoCodeQueryKey(projectId);
      void queryClient.invalidateQueries({ queryKey });
      broadcastQueryInvalidate(queryKey);
    },
  });

  return {
    push: mutation.mutateAsync,
    pending: mutation.isPending,
  };
}
