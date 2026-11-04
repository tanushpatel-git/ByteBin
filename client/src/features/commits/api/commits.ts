import { apiFetch } from "@/lib/http/api-client";

export type RepositoryCommit = {
  sha: string;
  shortSha: string;
  message: string;
  headline: string;
  description: string;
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
  description?: string;
  author: string;
  date: string;
  url: string;
  files: string[];
  diffSummary?: string;
};

export type CommitRetrievalMeta = {
  mode: string;
  milliseconds: number;
  embeddingMilliseconds: number;
  corpus: number;
  candidates: number;
  topK: number;
  bm25Candidates: number;
  newestCandidates: number;
  fusionK: number;
  weights: { bm25: number; vector: number };
  cache: { hits: number; misses: number; embedded: number; hitRate: number; degraded: boolean };
  embedding: { model: string | null; estimatedTokens: number };
  totalMilliseconds?: number;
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
    retrieval?: CommitRetrievalMeta;
    usage?: unknown;
    cost?: unknown;
  }>(`/api/github/repos/${encodeURIComponent(repoId)}/commits/query`, {
    method: "POST",
    body: JSON.stringify({ question, branch }),
  });
}
