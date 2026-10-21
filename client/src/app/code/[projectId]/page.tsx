"use client";

import { useParams, useSearchParams } from "next/navigation";
import { RepoCodeView } from "@/features/dashboard/components/RepoCodeView";

export default function CodePage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";
  const initialSub = useSearchParams().get("sub") ?? undefined;

  return <RepoCodeView projectId={projectId} initialSub={initialSub} />;
}
