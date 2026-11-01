"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  History,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  User,
} from "lucide-react";
import { apiFetch } from "@/lib/http/api-client";
import { askCommitFinder, getRecentCommits, type CommitQueryCommit, type RepositoryCommit } from "@/features/commits/api/commits";

const styles = {
  container: "mx-auto max-w-[1180px] px-4 py-6",
  header: "mb-6 flex flex-wrap items-start justify-between gap-4",
  title: "text-2xl font-semibold text-[#252721]",
  subtitle: "mt-1 text-sm text-[#666960]",
  card: "rounded-xl border border-[#deded1] bg-white/50 p-5",
  label: "mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#77796f]",
  select: "w-full rounded-lg border border-[#deded1] bg-white px-3 py-2 text-sm text-[#252721] outline-none focus:border-[#a4ab8d]",
  input: "w-full rounded-lg border border-[#deded1] bg-white px-3 py-2 text-sm text-[#252721] outline-none focus:border-[#a4ab8d]",
  textarea: "w-full resize-none rounded-lg border border-[#deded1] bg-white px-3 py-2.5 text-sm text-[#252721] outline-none focus:border-[#a4ab8d]",
  primary: "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#252721] px-4 text-sm text-white transition-colors hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-50",
  secondary: "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#deded1] bg-white/60 px-3 text-[11px] text-[#55584f] hover:border-[#a4ab8d]",
  example: "rounded-full border border-[#deded1] bg-white/60 px-3 py-1.5 text-[11px] text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#252721]",
  commitCard: "block rounded-lg border border-[#deded1] bg-white/70 p-3 transition-colors hover:border-[#a4ab8d]",
  commitSha: "font-mono text-[11px] font-semibold text-[#252721]",
  commitMeta: "flex items-center gap-1 text-[10px] text-[#77796f]",
  commitMessage: "mt-1.5 text-xs font-medium leading-5 text-[#3b3d37]",
};

const EXAMPLES = [
  "Where did I implement authentication?",
  "When was the dashboard added?",
  "Which commit introduced the payments flow?",
];

function formatDate(value: string) {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function shortSha(commit: { shortSha?: string; sha?: string }) {
  return commit.shortSha || commit.sha?.slice(0, 7) || "unknown";
}

function headline(commit: { headline?: string; message?: string }) {
  return commit.headline || commit.message?.split("\n")[0]?.trim() || "(no message)";
}

type RepoOption = {
  id: string;
  full_name: string;
  default_branch: string;
  private: boolean;
  description: string | null;
};
