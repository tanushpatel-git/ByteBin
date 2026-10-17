"use client";

import { useMutation } from "@tanstack/react-query";
import { createRepo, type CreateRepoInput, type CreateRepoResult } from "../api/repo";

/**
 * Creating a repo is a one-shot write, so it is a TanStack Query mutation rather than cached state.
 * The "already creating" guard is kept so a double-click cannot mint two projects.
 */
export function useCreateRepo() {
  const mutation = useMutation({ mutationFn: createRepo });

  async function create(input: CreateRepoInput): Promise<CreateRepoResult> {
    if (mutation.isPending) return { success: false, message: "A repo is already being created." };

    return mutation.mutateAsync(input);
  }

  return { pending: mutation.isPending, create };
}
