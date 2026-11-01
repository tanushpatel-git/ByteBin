"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Circle,
  FileCode2,
  FileText,
  FolderGit2,
  GitCommitHorizontal,
  LoaderCircle,
  BookmarkPlus,
  BookmarkMinus,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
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
import { Check, Copy, MessageCircle, Sparkles, Send } from "lucide-react";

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
  // Chat drawer
  chatHeadButton:
    "inline-flex h-[26px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#deded1] bg-white/50 px-2 text-[10px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e] disabled:opacity-45",
  chatIconButton:
    "grid size-[26px] shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-[#55584f] transition-colors hover:border-[#deded1] hover:bg-[#efeee2] disabled:opacity-45",
  historyToggle:
    "inline-flex h-[26px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#deded1] bg-white/50 px-2 text-[10px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] aria-pressed:border-[#a4ab8d] aria-pressed:bg-[#eef1e4] aria-pressed:text-[#33352e]",
  historyTrack: "relative h-[13px] w-[22px] shrink-0 rounded-full transition-colors",
  historyThumb: "absolute top-[2px] size-[9px] rounded-full bg-white shadow-sm transition-all",
  chatScroll: "min-h-0 flex-1 space-y-3 overflow-auto px-3 py-3",
  chatEmpty: "rounded-lg border border-dashed border-[#deded1] bg-white/40 px-3 py-4 text-[11px] leading-[1.6] text-[#77796f]",
  userRow: "flex max-w-full flex-col items-end gap-1",
  userBubble:
    "max-w-[85%] whitespace-pre-wrap break-words rounded-lg rounded-br-sm bg-[#252721] px-3 py-2 text-[11px] leading-[1.55] text-[#f4f4ec]",
  assistantCol: "flex max-w-[95%] flex-col items-start gap-1",
  assistantBubble: "rounded-lg rounded-bl-sm border border-[#deded1] bg-white/70 px-3 py-2 text-[11px] leading-[1.55] text-[#33352e]",
  roleLabel: "px-0.5 text-[9px] font-semibold uppercase tracking-[.5px] text-[#8a8c83]",
  sourcesBlock: "mt-1 w-full rounded-md border border-[#e8e7dc] bg-white/50 px-2.5 py-2",
  sourcesLabel: "mb-1 text-[9px] font-semibold uppercase tracking-[.45px] text-[#77796f]",
  sourceRow: "truncate font-mono text-[10px] text-[#55584f]",
  sourceScore: "text-[#8a8c83]",
  thinking: "flex items-center gap-1.5 px-1 text-[10px] text-[#77796f]",
  chatFoot: "shrink-0 border-t border-[#deded1] bg-white/50 p-2.5",
  chatInput:
    "w-full resize-none rounded-md border border-[#deded1] bg-white/60 px-2.5 py-1.5 text-[11px] text-[#33352e] outline-none focus:border-[#a4ab8d]",
  chatFootRow: "mt-1.5 flex items-center justify-between gap-2",
  chatHint: "min-w-0 truncate text-[9.5px] text-[#8a8c83]",
  askButton:
    "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#252721] bg-[#252721] px-2.5 text-[10px] font-medium text-white transition-colors hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-45",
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

type ChatRole = "user" | "assistant";

type Source = { file_path: string; score: number };

type ChatMessage = {
  role: ChatRole;
  content: string;
  sources?: Source[];
};

type ChatConversation = {
  id: string;
  title: string;
  messages: ChatMessage[];
  saved: boolean;
  autoSave: boolean;
  loaded: boolean;
  createdAt: string;
  updatedAt: string;
};

type SavedConversationSummary = {
  id: string;
  project_id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

/** Where the "save my AI history" choice lives, so it survives a reload like any other preference. */
const HISTORY_PREF_KEY = "bytebin.rag.saveHistory";

/** The AI panel starts on the right and can be widened up to most of the viewport by its resize handle. */
const CHAT_DEFAULT_WIDTH = 400;
const CHAT_MIN_WIDTH = 300;
const CHAT_MAX_WIDTH_RATIO = 0.9;

function clampChatWidth(width: number): number {
  const max = Math.max(CHAT_MIN_WIDTH, Math.round(window.innerWidth * CHAT_MAX_WIDTH_RATIO));
  return Math.min(Math.max(width, CHAT_MIN_WIDTH), max);
}

function newConversationId(): string {
  return crypto.randomUUID();
}

function titleFromTranscript(messages: ChatMessage[]): string {
  const first = messages.find((message) => message.role === "user")?.content.trim();
  return first ? first.split(/\r?\n/, 1)[0].trim().slice(0, 80) || "New conversation" : "New conversation";
}

function updatedTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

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
 * The save-history preference is an external store (localStorage) rather than component state: it is
 * read through `useSyncExternalStore`, so the server can render the default without a hydration
 * mismatch, and it stays in sync across tabs via the `storage` event.
 */
const historyPrefListeners = new Set<() => void>();
let historyPrefCache: boolean | null = null;

function readHistoryPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(HISTORY_PREF_KEY);
    return raw === null ? true : raw !== "off";
  } catch {
    return true;
  }
}

function subscribeHistoryPref(listener: () => void): () => void {
  historyPrefListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key && event.key !== HISTORY_PREF_KEY) return;
    historyPrefCache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    historyPrefListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function historyPrefSnapshot(): boolean {
  if (historyPrefCache === null) historyPrefCache = readHistoryPreference();
  return historyPrefCache;
}

function historyPrefServerSnapshot(): boolean {
  return true;
}

/** Persists the choice and notifies every reader (including other tabs, via `storage`). */
function writeHistoryPref(value: boolean): void {
  historyPrefCache = value;
  try {
    window.localStorage.setItem(HISTORY_PREF_KEY, value ? "on" : "off");
  } catch {
    // A blocked storage API only costs the preference, not the feature.
  }
  for (const listener of historyPrefListeners) listener();
}

/**
 * Full-screen, editable code viewer for one repo, reached from the Library's eye button. It is its own
 * route (outside the dashboard shell), so no sidebar or dashboard header competes with the code: the
 * window is a fixed-height editor, the file tree on the left (main repo files + each sub repo's files)
 * is pinned, and only the code pane on the right scrolls. Edits are held locally until **Push code**
 * sends each changed file group (the main repo, or one sub repo) through the push pipeline, which
 * regenerates the commit message/PR description and writes the files into Mongo.
 *
 * The AI panel is a running conversation, not a single Q/A: turns stack up like a terminal session,
 * the prior turns are sent with each question so answers follow the thread, and a **History** switch
 * decides whether the thread is kept in Upstash after the tab closes or forgotten the moment it is
 * turned off (or cleared).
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
  const [treeFilter, setTreeFilter] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatWidth, setChatWidth] = useState(CHAT_DEFAULT_WIDTH);
  const [question, setQuestion] = useState("");
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingConversationId, setLoadingConversationId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [status, setStatus] = useState("");
  const gutterRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatResizeRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const autoIndexed = useRef(false);

  const saveHistory = useSyncExternalStore(subscribeHistoryPref, historyPrefSnapshot, historyPrefServerSnapshot);

  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId) ?? null;
  const messages = activeConversation?.messages ?? [];
  const savedConversations = conversations.filter((conversation) => conversation.saved).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const unsavedConversations = conversations.filter((conversation) => !conversation.saved).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  function updateConversation(conversationId: string, update: (conversation: ChatConversation) => ChatConversation) {
    setConversations((current) => current.map((conversation) => (conversation.id === conversationId ? update(conversation) : conversation)));
  }

  useEffect(() => {
    if (authReady && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(`/code/${projectId}`)}`);
    }
  }, [authReady, projectId, router, user]);

  // A window narrower than the current panel width would leave it hanging off-screen.
  useEffect(() => {
    if (!chatOpen) return;
    const onResize = () => setChatWidth((width) => clampChatWidth(width));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [chatOpen]);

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

  /**
   * Indexes the repo for RAG. Without `force` the server skips the work when a recent marker says
   * the code is already indexed, so opening the chat never reloads and re-embeds the repo for
   * nothing; the explicit Index button passes `force` to re-index after a change.
   */
  const indexRepo = useCallback(
    async (force = false) => {
      setIndexing(true);
      setStatus("");
      try {
        const data = await apiFetch<{ chunks?: number; message?: string; skipped?: boolean }>("/api/rag/index", {
          method: "POST",
          body: JSON.stringify({ projectId, force }),
        });
        if (data.success) {
          setStatus(data.skipped ? (data.message ?? "Already indexed") : `Indexed ${data.chunks ?? 0} chunks`);
          // The Index button is a deliberate action, so it confirms; the automatic check on open
          // stays quiet and just sets the status line.
          if (force) {
            toast.show(data.skipped ? (data.message ?? "Already indexed.") : `Indexed ${data.chunks ?? 0} chunks.`, "success");
          }
        } else {
          setStatus(data.message || "Index failed");
          if (force) toast.show(data.message || "Index failed.", "error");
        }
      } catch {
        setStatus("Index failed");
      } finally {
        setIndexing(false);
      }
    },
    [projectId, toast],
  );

  // Indexing runs when the panel first opens in this session; the marker in front of it means that
  // is usually one cheap Redis read rather than a full re-index of the repo.
  useEffect(() => {
    if (chatOpen && !autoIndexed.current) {
      autoIndexed.current = true;
      void indexRepo();
    }
  }, [chatOpen, indexRepo]);

  // Saved conversation summaries are fetched whenever the panel opens. Unsaved transcripts never
  // leave component memory and are therefore absent after a refresh or route change.
  useEffect(() => {
    if (!chatOpen) return;

    let cancelled = false;
    setLoadingConversations(true);
    void (async () => {
      try {
        const data = await apiFetch<{ conversations: SavedConversationSummary[] }>(`/api/rag/conversations?projectId=${encodeURIComponent(projectId)}`);
        if (cancelled) return;
        if (!data.success) {
          setStatus(data.message);
          return;
        }

        setConversations((current) => {
          const existing = new Map(current.filter((conversation) => conversation.saved).map((conversation) => [conversation.id, conversation]));
          const saved = data.conversations.map((summary) => {
            const local = existing.get(summary.id);
            return {
              id: summary.id,
              title: summary.title,
              messages: local?.messages ?? [],
              saved: true,
              autoSave: false,
              loaded: local?.loaded ?? false,
              createdAt: summary.created_at,
              updatedAt: summary.updated_at,
            } satisfies ChatConversation;
          });
          const unsaved = current.filter((conversation) => !conversation.saved);
          return [...saved, ...unsaved];
        });
      } catch {
        if (!cancelled) setStatus("Could not load saved conversations.");
      } finally {
        if (!cancelled) setLoadingConversations(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [chatOpen, projectId]);

  // Keep the newest turn in view, the way a terminal auto-scrolls as output arrives.
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, asking]);

  /** Applies only to conversations started after the preference changes. */
  function toggleSaveHistory() {
    const next = !saveHistory;
    writeHistoryPref(next);
    toast.show(next ? "New conversations will auto-save." : "New conversations will stay temporary until you save them.", "success");
  }

  function startNewConversation() {
    const now = new Date().toISOString();
    const conversation: ChatConversation = {
      id: newConversationId(),
      title: "New conversation",
      messages: [],
      saved: false,
      autoSave: saveHistory,
      loaded: true,
      createdAt: now,
      updatedAt: now,
    };
    setConversations((current) => [...current, conversation]);
    setActiveConversationId(conversation.id);
    setQuestion("");
    setStatus("");
  }

  async function openConversation(conversationId: string) {
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    if (!conversation.saved || conversation.loaded) {
      setActiveConversationId(conversationId);
      setStatus("");
      return;
    }

    setLoadingConversationId(conversationId);
    const data = await apiFetch<{ conversation: { messages: ChatMessage[]; title: string; created_at: string; updated_at: string } }>(
      `/api/rag/conversations/${encodeURIComponent(conversationId)}?projectId=${encodeURIComponent(projectId)}`,
    );
    setLoadingConversationId(null);
    if (!data.success) {
      toast.show(data.message || "Could not open conversation.", "error");
      return;
    }
    updateConversation(conversationId, (current) => ({
      ...current,
      title: data.conversation.title,
      messages: data.conversation.messages,
      createdAt: data.conversation.created_at,
      updatedAt: data.conversation.updated_at,
      loaded: true,
    }));
    setActiveConversationId(conversationId);
    setStatus("");
  }

  async function saveConversation(conversationId: string) {
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation || conversation.saved) return;
    const data = await apiFetch<{ conversation: SavedConversationSummary }>("/api/rag/conversations", {
      method: "POST",
      body: JSON.stringify({
        projectId,
        conversationId,
        title: titleFromTranscript(conversation.messages),
        messages: conversation.messages,
      }),
    });
    if (!data.success) {
      toast.show(data.message || "Could not save conversation.", "error");
      return;
    }
    updateConversation(conversationId, (current) => ({
      ...current,
      title: data.conversation.title,
      saved: true,
      autoSave: false,
      updatedAt: data.conversation.updated_at,
    }));
    toast.show("Conversation saved.", "success");
  }

  async function unsaveConversation(conversationId: string) {
    const data = await apiFetch(`/api/rag/conversations/${encodeURIComponent(conversationId)}/unsave?projectId=${encodeURIComponent(projectId)}`, {
      method: "POST",
    });
    if (!data.success) {
      toast.show(data.message || "Could not unsave conversation.", "error");
      return;
    }
    updateConversation(conversationId, (current) => ({ ...current, saved: false, autoSave: false, updatedAt: new Date().toISOString() }));
    toast.show("Conversation unsaved. It stays available until this temporary session ends.", "success");
  }

  async function deleteConversation(conversationId: string) {
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation || !window.confirm(`Permanently delete “${conversation.title}”? This cannot be undone.`)) return;
    const data = await apiFetch(`/api/rag/conversations/${encodeURIComponent(conversationId)}?projectId=${encodeURIComponent(projectId)}`, {
      method: "DELETE",
    });
    if (!data.success) {
      toast.show(data.message || "Could not delete conversation.", "error");
      return;
    }
    setConversations((current) => current.filter((item) => item.id !== conversationId));
    if (activeConversationId === conversationId) setActiveConversationId(null);
    toast.show("Conversation permanently deleted.", "success");
  }

  async function renameConversation(conversationId: string) {
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation?.saved) return;
    const title = window.prompt("Conversation title", conversation.title)?.trim();
    if (!title || title === conversation.title) return;
    if (title.length > 80) {
      toast.show("Title must be 80 characters or fewer.", "error");
      return;
    }
    const data = await apiFetch(`/api/rag/conversations/${encodeURIComponent(conversationId)}?projectId=${encodeURIComponent(projectId)}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    });
    if (!data.success) {
      toast.show(data.message || "Could not rename conversation.", "error");
      return;
    }
    updateConversation(conversationId, (current) => ({ ...current, title, updatedAt: new Date().toISOString() }));
  }

  function closeChat() {
    setChatOpen(false);
    setConversations((current) => current.filter((conversation) => conversation.saved));
    if (activeConversation && !activeConversation.saved) setActiveConversationId(null);
    setQuestion("");
  }

  async function ask() {
    const text = question.trim();
    if (!text || asking) return;

    let conversation = activeConversation;
    if (!conversation) {
      const now = new Date().toISOString();
      conversation = {
        id: newConversationId(),
        title: "New conversation",
        messages: [],
        saved: false,
        autoSave: saveHistory,
        loaded: true,
        createdAt: now,
        updatedAt: now,
      };
      setConversations((current) => [...current, conversation!]);
      setActiveConversationId(conversation.id);
    }

    const target = conversation;
    const prior = target.messages.map(({ role, content: body }) => ({ role, content: body }));

    setQuestion("");
    setAsking(true);
    updateConversation(target.id, (current) => ({
      ...current,
      messages: [...current.messages, { role: "user", content: text }],
      title: current.title === "New conversation" ? titleFromTranscript([...current.messages, { role: "user", content: text }]) : current.title,
      updatedAt: new Date().toISOString(),
    }));
    const shouldPersist = target.saved || target.autoSave;

    try {
      const data = await apiFetch<{ answer?: string; sources?: Source[]; message?: string; persisted?: boolean }>("/api/rag/query", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          question: text,
          history: prior,
          conversationId: target.id,
          turnId: newConversationId(),
          persist: shouldPersist,
        }),
      });

      if (data.success) {
        const nextMessages = [...target.messages, { role: "user" as const, content: text }, { role: "assistant" as const, content: data.answer || "", sources: data.sources }];
        updateConversation(target.id, (current) => ({
          ...current,
          messages: [...current.messages, { role: "assistant", content: data.answer || "", sources: data.sources }],
          title: current.title === "New conversation" ? titleFromTranscript(nextMessages) : current.title,
          saved: shouldPersist && data.persisted === true ? true : data.persisted === false && shouldPersist ? false : current.saved,
          autoSave: data.persisted === false && shouldPersist ? false : current.autoSave,
          updatedAt: new Date().toISOString(),
        }));
        if (shouldPersist && data.persisted === false) setStatus("This exchange could not be saved. The transcript is still in this session; use Save to retry.");
        else if (data.persisted) setStatus("");
      } else {
        updateConversation(target.id, (current) => ({ ...current, messages: [...current.messages, { role: "assistant", content: data.message || "Query failed" }] }));
      }
    } catch {
      updateConversation(target.id, (current) => ({ ...current, messages: [...current.messages, { role: "assistant", content: "Query failed" }] }));
    } finally {
      setAsking(false);
    }
  }

  function onQuestionKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    void ask();
  }

  // Drag the inner edge in or out to resize the conversation panel.
  function onChatResizePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    chatResizeRef.current = { startX: event.clientX, startWidth: chatWidth };
  }

  function onChatResizePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = chatResizeRef.current;
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    setChatWidth(clampChatWidth(start.startWidth - (event.clientX - start.startX)));
  }

  function onChatResizePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    chatResizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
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
                  <button type="button" className={styles.detailsButton} onClick={() => setChatOpen(true)} title="Open AI chat">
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
          className="group fixed inset-y-0 right-0 z-50 flex flex-col border-l border-[#deded1] bg-[#fbfaf3] shadow-2xl"
          style={{ width: `${chatWidth}px`, maxWidth: "92vw" }}
          data-lenis-prevent
        >
          <div
            className="absolute inset-y-0 -left-1 z-20 w-2 touch-none cursor-col-resize"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize AI chat"
            title="Drag to resize the AI panel"
            onPointerDown={onChatResizePointerDown}
            onPointerMove={onChatResizePointerMove}
            onPointerUp={onChatResizePointerUp}
            onPointerCancel={onChatResizePointerUp}
          >
            <span className="absolute inset-y-2 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-[#a4ab8d]/0 transition-colors group-hover:bg-[#a4ab8d]/40" />
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#deded1] bg-white/60 px-3 py-2">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[#55584f]" />
              <span className="text-[11px] font-semibold text-[#33352e]">AI Code Chat</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className={styles.historyToggle}
                aria-pressed={saveHistory}
                onClick={toggleSaveHistory}
                title="Sets the default for new chats only. Existing saved conversations are never changed."
              >
                <span className={`${styles.historyTrack} ${saveHistory ? "bg-[#788064]" : "bg-[#c9cbb8]"}`}>
                  <span className={`${styles.historyThumb} ${saveHistory ? "left-[11px]" : "left-[2px]"}`} />
                </span>
                {saveHistory ? "Auto-save" : "Manual"}
              </button>
              <button
                type="button"
                className={styles.chatIconButton}
                onClick={startNewConversation}
                disabled={asking}
                title="Start a new conversation"
                aria-label="New conversation"
              >
                <MessageSquarePlus size={13} />
              </button>
              <button
                type="button"
                className={styles.chatHeadButton}
                onClick={() => void indexRepo(true)}
                disabled={indexing}
                title="Re-index the repo so answers use the latest code"
              >
                {indexing ? <LoaderCircle className={styles.spin} size={12} /> : <Sparkles size={12} />}
                {indexing ? "Indexing…" : "Index"}
              </button>
              <button className={styles.chatIconButton} type="button" onClick={closeChat} aria-label="Close chat">
                <X size={13} />
              </button>
            </div>
          </div>
          {status && <div className="shrink-0 border-b border-[#deded1] bg-white/40 px-3 py-1.5 text-[10px] text-[#55584f]">{status}</div>}
          <section className="max-h-52 shrink-0 overflow-y-auto border-b border-[#deded1] bg-white/35 px-3 py-2" aria-label="Conversation history">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[9px] font-semibold uppercase tracking-[.5px] text-[#77796f]">Conversations</p>
              <span className="text-[9px] text-[#8a8c83]">Auto-save affects new chats only</span>
            </div>
            <div className="mb-2">
              <p className="mb-1 text-[9px] font-semibold uppercase tracking-[.45px] text-[#55584f]">Saved · {savedConversations.length}</p>
              {loadingConversations && savedConversations.length === 0 ? (
                <p className="px-1 py-1 text-[10px] text-[#8a8c83]">Loading saved conversations…</p>
              ) : savedConversations.length === 0 ? (
                <p className="px-1 py-1 text-[10px] text-[#8a8c83]">No saved conversations yet.</p>
              ) : (
                <ul className="space-y-1">
                  {savedConversations.map((conversation) => (
                    <li key={conversation.id} className={`flex items-center gap-1 rounded-md px-1 py-1 ${activeConversationId === conversation.id ? "bg-[#e2e7d3]" : "hover:bg-[#efeee2]"}`}>
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void openConversation(conversation.id)} disabled={loadingConversationId === conversation.id}>
                        <span className="block truncate text-[10px] font-medium text-[#33352e]">{loadingConversationId === conversation.id ? "Opening…" : conversation.title}</span>
                        <span className="block text-[9px] text-[#8a8c83]">Updated {updatedTime(conversation.updatedAt)}</span>
                      </button>
                      <button type="button" className={styles.chatIconButton} onClick={() => void renameConversation(conversation.id)} title="Rename conversation" aria-label={`Rename ${conversation.title}`} disabled={asking}><Pencil size={11} /></button>
                      <button type="button" className={styles.chatIconButton} onClick={() => void unsaveConversation(conversation.id)} title="Unsave; keep temporarily in this session" aria-label={`Unsave ${conversation.title}`} disabled={asking}><BookmarkMinus size={12} /></button>
                      <button type="button" className={styles.chatIconButton} onClick={() => void deleteConversation(conversation.id)} title="Permanently delete" aria-label={`Delete ${conversation.title}`} disabled={asking}><Trash2 size={12} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-1 text-[9px] font-semibold uppercase tracking-[.45px] text-[#55584f]">Unsaved · {unsavedConversations.length}</p>
              {unsavedConversations.length === 0 ? (
                <p className="px-1 py-1 text-[10px] text-[#8a8c83]">Temporary conversations disappear when this panel closes.</p>
              ) : (
                <ul className="space-y-1">
                  {unsavedConversations.map((conversation) => (
                    <li key={conversation.id} className={`flex items-center gap-1 rounded-md px-1 py-1 ${activeConversationId === conversation.id ? "bg-[#e2e7d3]" : "hover:bg-[#efeee2]"}`}>
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void openConversation(conversation.id)}>
                        <span className="block truncate text-[10px] font-medium text-[#33352e]">{conversation.title}</span>
                        <span className="block text-[9px] text-[#8a8c83]">Updated {updatedTime(conversation.updatedAt)}</span>
                      </button>
                      <button type="button" className={`${styles.chatHeadButton} h-6`} onClick={() => void saveConversation(conversation.id)} disabled={asking} title="Save this transcript">
                        <BookmarkPlus size={11} /> Save
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <div ref={chatScrollRef} className={styles.chatScroll} data-lenis-prevent>
            {messages.length === 0 ? (
              <div className={styles.chatEmpty}>
                <p className="mb-1.5 font-semibold text-[#3a3c35]">Ask about this repo</p>
                <p>
                  Start a new chat or open one above. Saved chats persist across refreshes; unsaved chats stay in memory until this panel closes.
                </p>
              </div>
            ) : (
              messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={message.role === "user" ? styles.userRow : styles.assistantCol}>
                  <span className={styles.roleLabel}>{message.role === "user" ? "You" : "AI"}</span>
                  <div className={message.role === "user" ? styles.userBubble : styles.assistantBubble}>
                    {message.role === "user" ? message.content : <AiMarkdown content={message.content} />}
                  </div>
                  {message.sources && message.sources.length > 0 && (
                    <div className={styles.sourcesBlock}>
                      <p className={styles.sourcesLabel}>Sources</p>
                      <ul className="space-y-0.5">
                        {message.sources.map((source, sourceIndex) => (
                          <li key={`${source.file_path}-${sourceIndex}`} className={styles.sourceRow} title={source.file_path}>
                            {source.file_path} <span className={styles.sourceScore}>({source.score.toFixed(3)})</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))
            )}
            {asking && (
              <p className={styles.thinking}>
                <LoaderCircle className={styles.spin} size={12} /> Thinking…
              </p>
            )}
          </div>

          <div className={styles.chatFoot}>
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onQuestionKeyDown}
              placeholder="Ask about this codebase… (Enter to send)"
              rows={2}
              className={styles.chatInput}
              data-lenis-prevent
            />
            <div className={styles.chatFootRow}>
              <span
                className={styles.chatHint}
                title={activeConversation?.saved ? "Saved permanently until you unsave or delete it" : activeConversation?.autoSave ? "This new conversation will be saved after its first successful answer" : "Temporary: not written to the database"}
              >
                {activeConversation?.saved ? "Saved conversation" : activeConversation?.autoSave ? "Auto-save after first answer" : "Temporary conversation"}
              </span>
              <button type="button" className={styles.askButton} onClick={() => void ask()} disabled={asking || !question.trim()}>
                {asking ? <LoaderCircle className={styles.spin} size={12} /> : <Send size={12} />}
                {asking ? "Thinking…" : "Ask"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
