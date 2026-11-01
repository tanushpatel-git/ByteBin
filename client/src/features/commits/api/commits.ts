import { apiFetch } from "@/lib/http/api-client";

export type RepositoryCommit = {
  sha: string;
  shortSha: string;
  message: string;
  headline: string;
  authorName: string;
  authorLogin: string | null;
  date: string;
  url: string;
  files: string[];
};

export type CommitQueryCommit = {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string;
  url: string;
  files: string[];
};

export function getRecentCommits(repoId: string, branch?: string) {
  const params = new URLSearchParams({ limit: "30" });
  if (branch) params.set("branch", branch);
  return apiFetch<{ success: boolean; commits: RepositoryCommit[]; branch: string }>(
    `/api/github/repos/${encodeURIComponent(repoId)}/commits?${params.toString()}`,
  );
}

export function askCommitFinder(repoId: string, question: string, branch?: string) {
  return apiFetch<{
    success: boolean;
    answer: string;
    commits: CommitQueryCommit[];
    scanned: number;
    truncated: boolean;
    branch: string;
  }>(`/api/github/repos/${encodeURIComponent(repoId)}/commits/query`, {
    method: "POST",
    body: JSON.stringify({ question, branch }),
  });
}
