"use client";

import { useMutation } from "@tanstack/react-query";
import { deleteRepo, type DeleteRepoInput, type DeleteRepoResult } from "../api/repo";

/**
 * Deleting a repo (or a sub repo) is a one-shot write. Cache updates are applied by the caller from
 * `useLibrary` so the listener and the mutation stay independent concerns.
 */
export function useDeleteRepo() {
  const mutation = useMutation({ mutationFn: deleteRepo });

  async function remove(input: DeleteRepoInput): Promise<DeleteRepoResult> {
    if (mutation.isPending) return { success: false, message: "A delete is already in progress." };

    return mutation.mutateAsync(input);
  }

  return { pending: mutation.isPending, remove };
}
