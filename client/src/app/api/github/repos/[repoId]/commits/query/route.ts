import { NextRequest, NextResponse } from "next/server";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listRepositoryCommits, loadCommitDetails, type CommitEnrichment, type RepositoryCommit } from "@/server/github/app";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const MAX_QUESTION_CHARS = 4000;
const MAX_COMMITS_SCANNED = 300;
const MAX_FILES_TO_ENRICH = 12;

const STOP_WORDS = new Set([
  "where", "when", "what", "which", "who", "why", "how", "did", "does", "do", "i", "me", "my",
  "we", "our", "the", "a", "an", "in", "on", "at", "to", "for", "of", "and", "or", "is", "was",
  "were", "be", "been", "this", "that", "these", "those", "it", "its", "implement", "implemented",
  "implementation", "code", "coded", "add", "added", "make", "made", "change", "changed", "commit",
  "commits", "please", "find", "show", "tell", "can", "you", "with", "from", "into", "about",
]);

type QueryBody = {
  question?: string;
  branch?: string;
  maxPages?: number;
};

function tokenize(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_#.-]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

/**
 * The commit list endpoint omits changed files; fetching detail for all 300 commits would be slow.
 * Instead we enrich the commits whose messages best match the question plus the newest commits,
 * which covers the usual "where did I add X" question without an unbounded number of GitHub calls.
 */
function pickCommitsToEnrich(question: string, commits: RepositoryCommit[]) {
  const tokens = tokenize(question);
  const scored = commits
    .map((commit, index) => {
      const haystack = `${commit.message} ${commit.authorName}`.toLowerCase();
      const score = tokens.reduce((total, token) => total + (haystack.includes(token) ? 1 : 0), 0);
      return { commit, index, score };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const picks = [
    ...scored.filter((entry) => entry.score > 0).slice(0, MAX_FILES_TO_ENRICH - 6).map((entry) => entry.commit),
    ...commits.slice(0, 6),
  ];

  return [...new Set(picks.map((commit) => commit.sha))].slice(0, MAX_FILES_TO_ENRICH);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ repoId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const token = readBearerToken(req);
    if (!token) return unauthorized();

    const { repoId } = await params;
    const body = (await req.json().catch(() => null)) as QueryBody | null;
    const question = body?.question?.trim();
    if (!question) return NextResponse.json({ success: false, message: "question required" }, { status: 400 });
    if (question.length > MAX_QUESTION_CHARS) {
      return NextResponse.json({ success: false, message: "Question is too long" }, { status: 400 });
    }

    const requestedPages = typeof body?.maxPages === "number" && Number.isFinite(body.maxPages) ? Math.trunc(body.maxPages) : 3;
    const maxPages = Math.min(Math.max(requestedPages, 1), Math.ceil(MAX_COMMITS_SCANNED / 100));

    const history = await listRepositoryCommits(user.id, repoId, {
      branch: body?.branch?.trim() || undefined,
      perPage: 100,
      maxPages,
    });
    if (!history) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });

    const commits = history.commits.slice(0, MAX_COMMITS_SCANNED);
    if (commits.length === 0) {
      return NextResponse.json({
        success: true,
        answer: "No commits were found on this branch, so there is no commit history to search.",
        repo: history.repo,
        branch: history.branch,
        commits: [],
        scanned: 0,
        truncated: false,
      });
    }

    let detailsBySha: Record<string, CommitEnrichment> = {};
    try {
      detailsBySha = await loadCommitDetails(user.id, repoId, pickCommitsToEnrich(question, commits));
    } catch (error) {
      // Changed-file and diff enrichment is a bonus; the commit messages still answer the question.
      console.error("Could not enrich commits with changed files", error);
    }
    const enriched = commits.map((commit) => ({
      sha: commit.sha,
      shortSha: commit.shortSha,
      message: commit.message,
      description: commit.description,
      author: commit.authorName,
      date: commit.date,
      url: commit.url,
      files: detailsBySha[commit.sha]?.files ?? commit.files,
      diffSummary: detailsBySha[commit.sha]?.diffSummary ?? "",
    }));

    const backendUrl = serverEnv.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8008";
    let upstream: Response;
    try {
      upstream = await fetch(`${backendUrl}/api/commit/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ repo: history.repo.full_name, question, commits: enriched }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "Could not reach the commit finder service" }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as
      | {
          success?: boolean;
          answer?: string;
          commits?: unknown;
          retrieval?: unknown;
          usage?: unknown;
          cost?: unknown;
          message?: string;
        }
      | null;
    if (!upstream.ok || !payload || payload.success === false) {
      return NextResponse.json(
        { success: false, message: payload?.message || "Commit search failed" },
        { status: upstream.status || 502 },
      );
    }

    return NextResponse.json({
      success: true,
      answer: typeof payload.answer === "string" ? payload.answer : "",
      repo: history.repo,
      branch: history.branch,
      scanned: commits.length,
      truncated: history.truncated,
      commits: Array.isArray(payload.commits) ? payload.commits : enriched.slice(0, 16),
      retrieval: payload.retrieval,
      usage: payload.usage,
      cost: payload.cost,
    });
  } catch (error) {
    return serverError(error);
  }
}
