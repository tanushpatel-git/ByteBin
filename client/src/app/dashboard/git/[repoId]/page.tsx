"use client";

import { useParams } from "next/navigation";
import { GitWorkspace } from "@/features/git/components/GitWorkspace";

export default function GitRepoWorkspacePage() {
  const params = useParams<{ repoId: string }>();
  const repoId = params?.repoId ?? "";

  return <GitWorkspace repoId={repoId} />;
}
