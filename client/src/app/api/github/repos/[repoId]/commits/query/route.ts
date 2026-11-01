import { NextRequest, NextResponse } from "next/server";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listRepositoryCommits, loadCommitFiles, type RepositoryCommit } from "@/server/github/app";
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
