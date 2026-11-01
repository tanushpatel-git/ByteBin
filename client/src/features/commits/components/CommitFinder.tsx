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

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index} className="rounded bg-[#efeee2] px-1 py-0.5 font-mono text-[0.92em] text-[#3b3d37]">{part.slice(1, -1)}</code>;
    }
    return <span key={index}>{part}</span>;
  });
}

function AnswerText({ text }: { text: string }) {
  return (
    <div className="space-y-1.5 text-sm leading-6 text-[#3b3d37]">
      {text.split("\n").map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={index} className="h-2" />;
        if (trimmed === "---") return <hr key={index} className="my-3 border-[#e4e3d8]" />;
        if (trimmed.startsWith("### ")) return <h3 key={index} className="pt-2 text-[13px] font-semibold text-[#252721]">{renderInline(trimmed.slice(4))}</h3>;
        if (trimmed.startsWith("## ")) return <h2 key={index} className="pt-2 text-sm font-semibold text-[#252721]">{renderInline(trimmed.slice(3))}</h2>;
        if (trimmed.startsWith("# ")) return <h1 key={index} className="pt-2 text-base font-semibold text-[#252721]">{renderInline(trimmed.slice(2))}</h1>;
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="mt-[9px] size-1 shrink-0 rounded-full bg-[#93a97e]" />
              <span>{renderInline(trimmed.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }
        return <p key={index}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function CommitCard({ commit }: { commit: CommitQueryCommit }) {
  const sha = shortSha(commit);
  const files = Array.isArray(commit.files) ? commit.files : [];

  return (
    <a href={commit.url} target="_blank" rel="noreferrer" className={styles.commitCard}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={styles.commitSha}>#{sha}</span>
        <span className={styles.commitMeta}><CalendarDays size={11} />{formatDate(commit.date)}</span>
        <span className={styles.commitMeta}><User size={11} />{commit.author || "Unknown"}</span>
        <ExternalLink size={11} className="ml-auto text-[#8a8c83]" />
      </div>
      <p className={styles.commitMessage}>{headline(commit)}</p>
      {files.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {files.slice(0, 5).map((file) => (
            <span key={file} className="inline-flex items-center gap-1 rounded border border-[#e4e3d8] bg-[#fbfaf3] px-1.5 py-0.5 font-mono text-[9px] text-[#666960]">
              <FileCode2 size={9} />
              {file}
            </span>
          ))}
          {files.length > 5 && <span className="text-[9px] text-[#8a8c83]">+{files.length - 5} more</span>}
        </div>
      )}
    </a>
  );
}

function RecentCommitCard({ commit }: { commit: RepositoryCommit }) {
  return (
    <a href={commit.url} target="_blank" rel="noreferrer" className={styles.commitCard}>
      <div className="flex items-center gap-2">
        <GitCommitHorizontal size={13} className="text-[#77796f]" />
        <span className={styles.commitSha}>#{shortSha(commit)}</span>
        <span className={`${styles.commitMeta} ml-auto`}>{formatDate(commit.date)}</span>
      </div>
      <p className={styles.commitMessage}>{headline(commit)}</p>
      <p className="mt-1 text-[10px] text-[#77796f]">{commit.authorName}</p>
    </a>
  );
}

export function CommitFinder() {
  const router = useRouter();
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [connected, setConnected] = useState(false);
  const [repos, setRepos] = useState<RepoOption[]>([]);
  const [repoId, setRepoId] = useState("");
  const [branch, setBranch] = useState("");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState("");
  const [commits, setCommits] = useState<CommitQueryCommit[]>([]);
  const [scanned, setScanned] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState("");
  const [recentCommits, setRecentCommits] = useState<RepositoryCommit[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const loadRepos = useCallback(async () => {
    try {
      const result = await apiFetch<{ repos: RepoOption[]; connected: boolean }>("/api/github/repos");
      if (result.success) {
        const list = result.repos ?? [];
        setRepos(list);
        setConnected(Boolean(result.connected));
        if (list.length > 0) {
          const requestedRepo = new URLSearchParams(window.location.search).get("repo");
          const initial = list.find((repo) => String(repo.id) === requestedRepo) ?? list[0];
          setRepoId((current) => current || initial.id);
          setBranch((current) => current || initial.default_branch || "main");
        }
      } else {
        setConnected(false);
        setError(result.message || "Could not check the GitHub connection.");
      }
    } catch {
      setConnected(false);
      setError("Could not check the GitHub connection. Check that ByteBin’s server is running, then reload this page.");
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRepos();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadRepos]);

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingHistory(true);
      setHistoryError("");
      try {
        const result = await getRecentCommits(repoId, branch.trim() || undefined);
        if (cancelled) return;
        if (result.success) {
          setRecentCommits(result.commits ?? []);
        } else {
          setRecentCommits([]);
          setHistoryError(result.message || "Could not load commit history.");
        }
      } catch {
        if (!cancelled) setHistoryError("Could not load commit history.");
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [repoId, branch, historyRefreshKey]);

  const selectRepo = (id: string) => {
    const repo = repos.find((entry) => String(entry.id) === id);
    setRepoId(id);
    setBranch(repo?.default_branch || "main");
    setAnswer("");
    setCommits([]);
    setScanned(0);
    setTruncated(false);
    setError("");
  };

  const submit = async () => {
    if (!repoId || !question.trim() || asking) return;
    setAsking(true);
    setError("");
    setAnswer("");
    setCommits([]);
    try {
      const result = await askCommitFinder(repoId, question.trim(), branch.trim() || undefined);
      if (result.success) {
        setAnswer(result.answer || "");
        setCommits(result.commits ?? []);
        setScanned(result.scanned ?? 0);
        setTruncated(Boolean(result.truncated));
      } else {
        setError(result.message || "Commit search failed.");
      }
    } catch {
      setError("Commit search failed. Check that the commit finder service is running and try again.");
    } finally {
      setAsking(false);
    }
  };

  const retryHistory = () => {
    if (!repoId) return;
    setHistoryRefreshKey((current) => current + 1);
  };

}
