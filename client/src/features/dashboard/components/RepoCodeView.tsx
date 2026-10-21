"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Circle,
  FileCode2,
  FileText,
  FolderGit2,
  GitCommitHorizontal,
  LoaderCircle,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { useToast } from "@/lib/store/useToast";
import { type RepoCode } from "../api/repo";
import { useRepoCode } from "../hooks/useRepoCode";
import { usePushRepoCode } from "../hooks/usePushRepoCode";
import { AiMarkdown } from "@/components/AiMarkdown";
import { apiFetch } from "@/lib/http/api-client";
import { MessageCircle, Sparkles, Send } from "lucide-react";
import { Check, Copy } from "lucide-react";

const styles = {
  screen: "flex h-screen w-screen flex-col overflow-hidden bg-[#fbfaf3] text-[#252721] max-[820px]:h-auto max-[820px]:overflow-visible",
  topBar: "flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#deded1] bg-[#fbfaf3] px-4 py-2.5",
  topLeft: "flex min-w-0 items-center gap-3",
  back: "inline-flex h-[34px] w-fit shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#deded1] bg-white/60 px-3 text-[11px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:bg-white hover:text-[#33352e]",
  brand:
    "flex min-w-0 items-center gap-2.5 [&>span]:grid [&>span]:size-8 [&>span]:shrink-0 [&>span]:place-items-center [&>span]:rounded-md [&>span]:border [&>span]:border-[#deded2] [&>span]:bg-white/50 [&>span]:text-[#55584f] [&>strong]:block [&>strong]:max-w-[42vw] [&>strong]:truncate [&>strong]:text-[12px] [&>strong]:font-semibold [&>strong]:text-[#33352e] [&>code]:block [&>code]:max-w-[42vw] [&>code]:truncate [&>code]:font-mono [&>code]:text-[10px] [&>code]:text-[#8a8c83]",
  actions: "flex shrink-0 items-center gap-2",
  refreshButton:
    "inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#deded1] bg-white/60 text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e] disabled:cursor-not-allowed disabled:opacity-55",
  pushButton:
    "inline-flex h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#252721] bg-[#252721] px-3.5 text-[11px] font-medium text-white transition-colors hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-45",
  body: "grid min-h-0 flex-1 overflow-hidden max-[820px]:flex max-[820px]:flex-col",
  bodyTwoCols: "grid-cols-[270px_minmax(0,1fr)]",
  bodyThreeCols: "grid-cols-[270px_minmax(0,1fr)_360px] max-[1180px]:grid-cols-[230px_minmax(0,1fr)_320px]",
  tree: "flex min-h-0 min-w-0 flex-col overflow-hidden border-r border-[#e8e7dc] bg-[#f6f5ec] max-[820px]:max-h-[240px] max-[820px]:border-b max-[820px]:border-r-0",
  treeFilterWrap: "relative shrink-0 border-b border-[#e8e7dc] bg-[#f6f5ec] px-2.5 py-2",
  treeFilterIcon: "pointer-events-none absolute left-[19px] top-1/2 -translate-y-1/2 text-[#8a8c83]",
  treeFilter:
    "h-[30px] w-full rounded-md border border-[#deded1] bg-white/60 pl-[30px] pr-2 text-[11px] text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  treeFilterClear:
    "absolute right-[13px] top-1/2 grid size-[18px] -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[#8a8c83] hover:bg-[#e9e8db] hover:text-[#33352e]",
  treeScroll: "min-h-0 flex-1 overflow-auto py-2",
  groupLabel: "flex items-center gap-1.5 px-3 pb-1 pt-2 text-[10px] font-semibold tracking-[.45px] text-[#77796f] [&_span]:truncate",
  fileRow:
    "flex w-full cursor-pointer items-center gap-2 px-3 py-[7px] text-left text-[11px] text-[#4a4d44] transition-colors hover:bg-[#e9e8db]",
  fileRowActive: "bg-[#e2e7d3] text-[#33352e]",
  fileIcon: "shrink-0 text-[#8a8c83]",
  filePath: "min-w-0 flex-1 truncate",
  dirtyDot: "shrink-0 text-[#b9822f]",
  node: "flex items-center gap-2 px-3 py-[7px] text-[11px] text-[#77796f]",
  codePane: "flex min-h-0 min-w-0 flex-col overflow-hidden bg-[#fbfaf3]",
  codeBar: "flex shrink-0 items-center justify-between gap-3 border-b border-[#e8e7dc] bg-white/50 px-4 py-2.5",
  codeBarPath: "min-w-0 flex-1 truncate font-mono text-[11px] text-[#55584f]",
  codeBarRight: "flex shrink-0 items-center gap-2",
  codeBarStat: "hidden shrink-0 text-[10px] text-[#8a8c83] min-[520px]:block",
  dirtyPill:
    "inline-flex items-center gap-1 rounded-full border border-[#e2cba0] bg-[#f7f0df] px-2 py-[2px] text-[10px] font-medium text-[#8f6a1f]",
  detailsButton:
    "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#deded1] bg-white/50 px-2 py-[3px] text-[10px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e] aria-pressed:border-[#a4ab8d] aria-pressed:bg-[#eef1e4] aria-pressed:text-[#33352e]",
  details:
    "flex min-h-0 min-w-0 flex-col overflow-hidden border-l border-[#e8e7dc] bg-[#f6f5ec] max-[820px]:max-h-[340px] max-[820px]:border-l-0 max-[820px]:border-t",
  detailsHead: "flex shrink-0 items-center justify-between gap-2 border-b border-[#e8e7dc] bg-white/60 px-4 py-2.5",
  detailsTitle: "flex min-w-0 items-center gap-2 text-[11px] font-semibold text-[#3a3c35] [&>span]:truncate",
  detailsClose:
    "grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-[#55584f] hover:border-[#deded1] hover:bg-[#efeee2]",
  detailsScroll: "min-h-0 flex-1 overflow-auto px-4 py-3.5",
  detailsSection: "mt-4 first:mt-0",
  detailsLabelRow: "mb-1.5 flex items-center justify-between gap-2",
  detailsLabel: "flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.4px] text-[#77796f]",
  detailsCopy:
    "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#deded1] bg-white/50 px-2 py-[3px] text-[10px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e]",
  detailsCommit: "grid gap-2 rounded-md border border-[#deded1] bg-white/60 px-3 py-2.5",
  commitSubjectRow: "flex items-start gap-1.5",
  commitType:
    "mt-px inline-flex shrink-0 rounded-full border px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase leading-[1.5] tracking-[.4px]",
  commitSubject: "min-w-0 break-words font-mono text-[11.5px] font-medium leading-[1.55] text-[#33352e]",
  detailsPr: "grid gap-2.5 rounded-md border border-[#deded1] bg-white/60 px-3 py-2.5",
  prTitle: "break-words text-[12px] font-semibold leading-[1.4] text-[#252721]",
  detailsGroup:
    "mb-2 inline-flex max-w-full truncate rounded-full border border-[#deded1] bg-white/50 px-2 py-[2px] text-[10px] text-[#55584f]",
  detailsEmpty: "rounded-md border border-dashed border-[#deded1] bg-white/40 px-3 py-3 text-[11px] text-[#77796f]",
  editorWrap: "relative min-h-0 flex-1 overflow-hidden",
  gutter:
    "absolute inset-y-0 left-0 w-[56px] overflow-hidden border-r border-[#e8e7dc] bg-white/40 py-3 text-right font-mono text-[11.5px] leading-[1.65] text-[#b0b2a8]",
  gutterLine: "pr-3",
  editor:
    "absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent py-3 pl-[68px] pr-4 font-mono text-[11.5px] leading-[1.65] text-[#2f312a] outline-none [tab-size:2]",
  state: "grid flex-1 place-items-center px-6 py-16 text-center [&>p]:text-xs [&>p]:text-[#77796f]",
  spin: "animate-spin",
};

/**
 * Conventional-commit tones: the types a reader scans for get their own colour, everything else
 * shares one neutral chip. Purely presentational — an unknown type still renders, just plainly.
 */
const COMMIT_TYPE_TONE: Record<string, string> = {
  feat: "border-[#cdd6bd] bg-[#f1f4e7] text-[#3d4433]",
  fix: "border-[#e2cbc4] bg-[#f7ece9] text-[#8d4437]",
  perf: "border-[#e2cba0] bg-[#f7f0df] text-[#8f6a1f]",
};
const COMMIT_TYPE_TONE_FALLBACK = "border-[#deded1] bg-white/70 text-[#55584f]";

/**
 * Splits a generated commit message into its conventional type, the subject that follows the
 * `type(scope): ` prefix, and the body — so the panel can badge the type, headline the subject,
 * and hand only the body to the markdown renderer instead of showing one raw block.
 */
function splitCommit(raw: string): { type: string | null; subject: string; body: string } {
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim().length > 0);
  const subject = (lines[start] ?? "").trim();
  const body = lines
    .slice(start + 1)
    .join("\n")
    .trim();

  // Require a subject after the prefix, so a bare `feat:` falls back to showing the whole line.
  const match = /^([a-z]+)(?:\([^)]*\))?!?:\s*(.+)$/i.exec(subject);
  if (!match) return { type: null, subject, body };
  return { type: match[1].toLowerCase(), subject: match[2].trim(), body };
}

/**
 * Takes the first line of the PR description as its title — stripping the `#`/`**` the model often
 * wraps it in — and leaves the rest as the body. A description that opens with a list item has no
 * title worth splitting off, so it is rendered whole as markdown.
 */
function splitPr(raw: string): { title: string; body: string } {
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim().length > 0);
  const first = (lines[start] ?? "").trim();
  if (/^([-*]|\d+[.)])\s/.test(first)) return { title: "", body: raw.trim() };

  const title = first
    .replace(/^#+\s*/, "")
    .replace(/^\*\*(.+)\*\*$/, "$1")
    .trim();
  const body = lines
    .slice(start + 1)
    .join("\n")
    .trim();
  return { title, body };
}

/** Copies to the clipboard, falling back to a hidden textarea where the async API is unavailable. */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** Copy affordance for the Commit & PR sections — confirms in place for a moment on success. */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    void copyText(value).then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  }

  return (
    <button type="button" className={styles.detailsCopy} title={`Copy ${label}`} aria-label={`Copy ${label}`} onClick={copy}>
      {copied ? <Check size={11} /> : <Copy size={11} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

type Group = {
  key: string;
  label: string;
  codeId: string;
  files: Record<string, string>;
  commitMessage?: string | null;
  prDescription?: string | null;
};

const editKey = (groupKey: string, path: string) => `${groupKey}\u0000${path}`;

function groupFiles(repo: RepoCode): Group[] {
  const groups: Group[] = [];

  if (repo.files && Object.keys(repo.files).length > 0) {
    groups.push({
      key: "main",
      label: repo.name,
      codeId: repo.codeId,
      files: repo.files,
      commitMessage: repo.commitMessage,
      prDescription: repo.prDescription,
    });
  }

  for (const sub of repo.subFiles) {
    if (sub.files && Object.keys(sub.files).length > 0) {
      groups.push({
        key: `sub:${sub.name}`,
        label: sub.name,
        codeId: sub.codeId,
        files: sub.files,
        commitMessage: sub.commitMessage,
        prDescription: sub.prDescription,
      });
    }
  }

  return groups;
}

/**
 * Full-screen, editable code viewer for one repo, reached from the Library's eye button. It is its own
 * route (outside the dashboard shell), so no sidebar or dashboard header competes with the code: the
 * window is a fixed-height editor, the file tree on the left (main repo files + each sub repo's files)
 * is pinned, and only the code pane on the right scrolls. Edits are held locally until **Push code**
 * sends each changed file group (the main repo, or one sub repo) through the push pipeline, which
 * regenerates the commit message/PR description and writes the files into Mongo.
 */
export function RepoCodeView({ projectId, initialSub }: { projectId: string; initialSub?: string }) {
  const router = useRouter();
  const toast = useToast();
  const user = useAppSelector(selectAuthUser);
  const authReady = useAppSelector(selectAuthReady);
  const { repo, loading, reloading, error, reload } = useRepoCode(projectId);
  const { push, pending: pushing } = usePushRepoCode(projectId);
  const [picked, setPicked] = useState<{ groupKey: string; path: string } | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [showDetails, setShowDetails] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<{ file_path: string; score: number }[]>([]);
  const [asking, setAsking] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [status, setStatus] = useState("");
  const [treeFilter, setTreeFilter] = useState("");
  const gutterRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (authReady && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(`/code/${projectId}`)}`);
    }
  }, [authReady, projectId, router, user]);

  const groups = useMemo(() => (repo ? groupFiles(repo) : []), [repo]);

  // The sub repo brought in from the Library's eye button. While it is active the main repo (and any
  // sibling sub) is dropped from the tree, so the viewer shows only the code the user asked to see.
  const scopedSub = useMemo(() => groups.find((group) => group.key === `sub:${initialSub}`), [groups, initialSub]);
  const visibleRootGroups = useMemo(() => (scopedSub ? [scopedSub] : groups), [groups, scopedSub]);

  // The selection the viewer falls back to before the user picks a file: the sub repo named in the
  // URL (set when the eye was clicked on a sub), otherwise the main repo — then its first file.
  const fallback = useMemo(() => {
    const preferred = initialSub ? groups.find((group) => group.label === initialSub) : undefined;
    const group = preferred ?? groups[0];
    if (!group) return null;

    const path = Object.keys(group.files)[0];
    return path ? { groupKey: group.key, path } : null;
  }, [groups, initialSub]);

  const selected = picked ?? fallback;
  const activeGroup = selected ? groups.find((group) => group.key === selected.groupKey) : undefined;
  const activePath = selected?.path;
  const original = activeGroup && activePath !== undefined ? activeGroup.files[activePath] : undefined;
  const editId = selected ? editKey(selected.groupKey, selected.path) : null;
  const content = editId && editId in edits ? edits[editId] : (original ?? "");

  const lineCount = content.split("\n").length;

  // The Commit & PR panel's content, parsed once per render so the JSX below stays declarative.
  const commit = activeGroup?.commitMessage?.trim() ? splitCommit(activeGroup.commitMessage) : null;
  const pr = activeGroup?.prDescription?.trim() ? splitPr(activeGroup.prDescription) : null;

  // One entry per group with at least one file whose edit differs from what the server currently holds.
  const dirtyGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          group,
          changed: Object.keys(group.files).filter((path) => {
            const key = editKey(group.key, path);
            return key in edits && edits[key] !== group.files[path];
          }),
        }))
        .filter((entry) => entry.changed.length > 0),
    [edits, groups],
  );

  const dirtyCount = dirtyGroups.reduce((total, entry) => total + entry.changed.length, 0);

  // File-tree filter: only paths (and groups) matching the query stay visible. Scoped to the group the
  // viewer is limited to, so a sub-repo view never lists the main repo's files.
  const visibleGroups = useMemo(() => {
    const query = treeFilter.trim().toLowerCase();
    if (!query) return visibleRootGroups.map((group) => ({ group, paths: Object.keys(group.files) }));

    return visibleRootGroups
      .map((group) => ({
        group,
        paths: Object.keys(group.files).filter((path) => path.toLowerCase().includes(query) || group.label.toLowerCase().includes(query)),
      }))
      .filter((entry) => entry.paths.length > 0);
  }, [visibleRootGroups, treeFilter]);

  function isDirtyFile(groupKey: string, path: string) {
    const key = editKey(groupKey, path);
    const group = groups.find((item) => item.key === groupKey);
    return key in edits && group ? edits[key] !== group.files[path] : false;
  }

  function onEdit(value: string) {
    if (!editId) return;
    setEdits((prev) => ({ ...prev, [editId]: value }));
  }

  function onEditorKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Tab") return;

    event.preventDefault();
    const el = event.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    onEdit(`${el.value.slice(0, start)}  ${el.value.slice(end)}`);
    window.requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }

  function syncScroll() {
    if (gutterRef.current && editorRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop;
    }
  }

  async function handlePush() {
    if (pushing || dirtyGroups.length === 0) return;

    let pushed = 0;

    for (const { group } of dirtyGroups) {
      const files: Record<string, string> = {};
      for (const path of Object.keys(group.files)) {
        const key = editKey(group.key, path);
        files[path] = key in edits ? edits[key] : group.files[path];
      }

      const result = await push({ subFileName: group.key === "main" ? undefined : group.label, files });
      if (!result.success) {
        toast.show(result.message, "error");
        return;
      }

      pushed += 1;
      setEdits((prev) => {
        const next = { ...prev };
        for (const path of Object.keys(group.files)) delete next[editKey(group.key, path)];
        return next;
      });
    }

    toast.show(pushed === 1 ? "Code pushed successfully." : `${pushed} file groups pushed successfully.`, "success");
  }

  async function indexRepo() {
    setIndexing(true);
    setStatus("");
    try {
      const data = await apiFetch<{ chunks?: number; message?: string; success?: boolean }>("/api/rag/index", {
        method: "POST",
        body: JSON.stringify({ projectId }),
      });
      setStatus(data.success ? `Indexed ${data.chunks ?? 0} chunks` : data.message || "Index failed");
    } catch {
      setStatus("Index failed");
    } finally {
      setIndexing(false);
    }
  }

  async function ask() {
    if (!question.trim()) return;
    setAsking(true);
    setAnswer("");
    setSources([]);
    try {
      const data = await apiFetch<{
        answer?: string;
        sources?: { file_path: string; score: number }[];
        message?: string;
        success?: boolean;
      }>("/api/rag/query", {
        method: "POST",
        body: JSON.stringify({ projectId, question }),
      });
      if (data.success) {
        setAnswer(data.answer || "");
        setSources(data.sources || []);
      } else {
        setAnswer(data.message || "Query failed");
      }
    } catch {
      setAnswer("Query failed");
    } finally {
      setAsking(false);
    }
  }

  const currentPathLabel =
    activeGroup && activePath !== undefined ? (activeGroup.key === "main" ? activePath : `${activeGroup.label} / ${activePath}`) : "";

  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <div className={styles.topLeft}>
          <button type="button" className={styles.back} onClick={() => router.push("/dashboard/library")}>
            <ArrowLeft size={13} /> Back to library
          </button>
          <div className={styles.brand}>
            <span>
              <FolderGit2 size={15} />
            </span>
            <div>
              <strong>{repo?.name ?? "Repo code"}</strong>
              <code>{repo?.codeId ?? projectId}</code>
            </div>
          </div>
        </div>
        <div className={styles.actions}>
          <button
            className={styles.refreshButton}
            type="button"
            onClick={() => {
              void reload().then((result) => {
                toast.show(result.success ? "Code reloaded." : result.message, result.success ? "success" : "error");
              });
            }}
            disabled={loading || reloading || pushing}
            title="Reload code (bypasses the cache)"
            aria-label="Reload code"
          >
            <RefreshCw size={14} className={loading || reloading ? styles.spin : undefined} />
          </button>
          <button
            className={styles.pushButton}
            type="button"
            onClick={() => void handlePush()}
            disabled={dirtyCount === 0 || pushing}
            title="Push code"
          >
            {pushing ? <LoaderCircle className={styles.spin} size={14} /> : <Upload size={14} />}
            {pushing ? "Pushing…" : dirtyCount > 0 ? `Push code (${dirtyCount})` : "Push code"}
          </button>
        </div>
      </header>

      <div className={`${styles.body} ${showDetails ? styles.bodyThreeCols : styles.bodyTwoCols}`}>
        <aside className={styles.tree}>
          {visibleGroups.length > 0 && (
            <div className={styles.treeFilterWrap}>
              <Search className={styles.treeFilterIcon} size={13} />
              <input
                className={styles.treeFilter}
                type="search"
                value={treeFilter}
                onChange={(event) => setTreeFilter(event.target.value)}
                placeholder="Filter files…"
                aria-label="Filter files"
                data-lenis-prevent
              />
              {treeFilter && (
                <button
                  type="button"
                  className={styles.treeFilterClear}
                  onClick={() => setTreeFilter("")}
                  aria-label="Clear file filter"
                  title="Clear filter"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          )}
          <div className={styles.treeScroll} data-lenis-prevent>
            {loading ? (
              <div className={styles.node}>
                <LoaderCircle className={styles.spin} size={13} /> Loading code…
              </div>
            ) : visibleGroups.length === 0 ? (
              <div className={styles.node}>{visibleRootGroups.length === 0 ? "No files" : "No files match your filter"}</div>
            ) : (
              visibleGroups.map(({ group, paths }) => (
                <div key={group.key}>
                  <div className={styles.groupLabel}>
                    <FolderGit2 size={12} />
                    <span>{group.label}</span>
                  </div>
                  {paths.map((path) => {
                    const isActive = selected?.groupKey === group.key && selected.path === path;
                    return (
                      <button
                        key={`${group.key}/${path}`}
                        type="button"
                        className={`${styles.fileRow}${isActive ? ` ${styles.fileRowActive}` : ""}`}
                        onClick={() => setPicked({ groupKey: group.key, path })}
                        title={path}
                      >
                        <FileCode2 className={styles.fileIcon} size={13} />
                        <span className={styles.filePath}>{path}</span>
                        {isDirtyFile(group.key, path) && <Circle className={styles.dirtyDot} size={7} fill="currentColor" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </aside>

        <div className={styles.codePane}>
          {error ? (
            <div className={styles.state}>
              <p>{error}</p>
            </div>
          ) : loading ? (
            <div className={styles.state}>
              <p>Loading code…</p>
            </div>
          ) : activeGroup && activePath !== undefined && original !== undefined ? (
            <>
              <div className={styles.codeBar}>
                <span className={styles.codeBarPath}>{currentPathLabel}</span>
                <div className={styles.codeBarRight}>
                  <span className={styles.codeBarStat}>{lineCount} lines</span>
                  {isDirtyFile(activeGroup.key, activePath) && <span className={styles.dirtyPill}>Unsaved changes</span>}
                  <button
                    type="button"
                    className={styles.detailsButton}
                    onClick={() => {
                      setChatOpen(true);
                      void indexRepo();
                    }}
                    title="Open AI chat"
                  >
                    <MessageCircle size={12} /> AI chat
                  </button>
                  <button
                    type="button"
                    className={styles.detailsButton}
                    onClick={() => setShowDetails((open) => !open)}
                    aria-pressed={showDetails}
                    title="Show the AI commit & PR for this group"
                  >
                    <GitCommitHorizontal size={12} /> Commit &amp; PR
                  </button>
                </div>
              </div>
              <div className={styles.editorWrap}>
                <div ref={gutterRef} className={styles.gutter} aria-hidden="true" data-lenis-prevent>
                  {Array.from({ length: lineCount }, (_, index) => (
                    <div key={index} className={styles.gutterLine}>
                      {index + 1}
                    </div>
                  ))}
                </div>
                <textarea
                  ref={editorRef}
                  className={styles.editor}
                  data-lenis-prevent
                  value={content}
                  spellCheck={false}
                  wrap="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-label={currentPathLabel}
                  onChange={(event) => onEdit(event.target.value)}
                  onKeyDown={onEditorKeyDown}
                  onScroll={syncScroll}
                />
              </div>
            </>
          ) : (
            <div className={styles.state}>
              <p>No code has been pushed to this repo yet. Push from the CLI first, then edit here.</p>
            </div>
          )}
        </div>

        {showDetails && (
          <aside className={styles.details}>
            <div className={styles.detailsHead}>
              <span className={styles.detailsTitle}>
                <GitCommitHorizontal size={13} /> Commit &amp; PR
              </span>
              <button className={styles.detailsClose} type="button" aria-label="Close commit and PR" onClick={() => setShowDetails(false)}>
                <X size={13} />
              </button>
            </div>
            <div className={styles.detailsScroll} data-lenis-prevent>
              {activeGroup ? (
                <>
                  <span className={styles.detailsGroup}>
                    {activeGroup.key === "main" ? `main · ${activeGroup.label}` : `sub · ${activeGroup.label}`}
                  </span>

                  <section className={styles.detailsSection}>
                    <div className={styles.detailsLabelRow}>
                      <p className={styles.detailsLabel}>
                        <GitCommitHorizontal size={11} /> Commit message
                      </p>
                      {activeGroup.commitMessage && <CopyButton value={activeGroup.commitMessage} label="commit message" />}
                    </div>
                    {commit ? (
                      <div className={styles.detailsCommit}>
                        <div className={styles.commitSubjectRow}>
                          {commit.type && (
                            <span className={`${styles.commitType} ${COMMIT_TYPE_TONE[commit.type] ?? COMMIT_TYPE_TONE_FALLBACK}`}>
                              {commit.type}
                            </span>
                          )}
                          <span className={styles.commitSubject}>{commit.subject}</span>
                        </div>
                        {commit.body && <AiMarkdown content={commit.body} />}
                      </div>
                    ) : (
                      <p className={styles.detailsEmpty}>No commit yet. Push this group (CLI or Push code) to generate one.</p>
                    )}
                  </section>

                  <section className={styles.detailsSection}>
                    <div className={styles.detailsLabelRow}>
                      <p className={styles.detailsLabel}>
                        <FileText size={11} /> Pull request
                      </p>
                      {activeGroup.prDescription && <CopyButton value={activeGroup.prDescription} label="pull request description" />}
                    </div>
                    {pr ? (
                      <div className={styles.detailsPr}>
                        {pr.title && <p className={styles.prTitle}>{pr.title}</p>}
                        {pr.body && <AiMarkdown content={pr.body} />}
                      </div>
                    ) : (
                      <p className={styles.detailsEmpty}>No PR description yet. It is generated on the next push.</p>
                    )}
                  </section>
                </>
              ) : (
                <p className={styles.detailsEmpty}>Select a file to see its group&apos;s commit and PR.</p>
              )}
            </div>
          </aside>
        )}
      </div>

      {chatOpen && (
        <div
          className="fixed inset-y-0 right-0 z-50 flex w-[400px] max-w-[90vw] flex-col border-l border-[#deded1] bg-[#fbfaf3] shadow-2xl"
          data-lenis-prevent
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#deded1] bg-white/60 px-3 py-2">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[#55584f]" />
              <span className="text-[11px] font-semibold text-[#33352e]">AI Code Chat</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void indexRepo()}
                disabled={indexing}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#deded1] bg-white/50 px-2 text-[10px] font-medium text-[#55584f] hover:border-[#a4ab8d] disabled:opacity-45"
              >
                {indexing ? <LoaderCircle className="animate-spin" size={12} /> : <Sparkles size={12} />}
                {indexing ? "Indexing…" : "Index"}
              </button>
              <button
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-[#55584f] hover:border-[#deded1] hover:bg-[#efeee2]"
                type="button"
                onClick={() => setChatOpen(false)}
              >
                <X size={13} />
              </button>
            </div>
          </div>
          {status && <div className="shrink-0 border-b border-[#deded1] bg-white/40 px-3 py-1.5 text-[10px] text-[#55584f]">{status}</div>}
          <div className="min-h-0 flex-1 overflow-auto px-3 py-3" data-lenis-prevent>
            {answer ? (
              <div className="rounded-md border border-[#deded1] bg-white/60 px-3 py-2">
                <AiMarkdown content={answer} />
              </div>
            ) : (
              <p className="text-[11px] text-[#77796f]">Indexing repo… then ask a question.</p>
            )}
            {sources.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.4px] text-[#77796f]">Sources</p>
                <ul className="space-y-1">
                  {sources.map((s, i) => (
                    <li key={i} className="truncate font-mono text-[10px] text-[#55584f]" title={s.file_path}>
                      {s.file_path} <span className="text-[#8a8c83]">({s.score.toFixed(3)})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="shrink-0 border-t border-[#deded1] bg-white/50 p-2.5">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about this codebase..."
              rows={2}
              className="w-full resize-none rounded-md border border-[#deded1] bg-white/60 px-2.5 py-1.5 text-[11px] text-[#33352e] outline-none focus:border-[#a4ab8d]"
              data-lenis-prevent
            />
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={() => void ask()}
                disabled={asking || !question.trim()}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#252721] bg-[#252721] px-2.5 text-[10px] font-medium text-white transition-colors hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {asking ? <LoaderCircle size={12} className="animate-spin" /> : <Send size={12} />}
                {asking ? "Thinking…" : "Ask"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
