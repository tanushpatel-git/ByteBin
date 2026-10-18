"use client";

import { useParams } from "next/navigation";
import { RepoCodeView } from "@/features/dashboard/components/RepoCodeView";

export default function CodePage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";

  return <RepoCodeView projectId={projectId} />;
}
