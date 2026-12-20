"use client";

import { useCallback, useEffect, useRef, useState, type WheelEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Database,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  LoaderCircle,
  MessageSquare,
  MonitorPlay,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Upload,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/http/api-client";
import { AiMarkdown } from "@/components/AiMarkdown";

const styles = {
  container: "flex h-[calc(100dvh-105px)] min-h-0 flex-col overflow-hidden bg-[#fbfaf3] max-[850px]:h-[calc(100dvh-88px)] max-[560px]:h-[calc(100dvh-82px)]",
  topBar: "sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-[#deded1] bg-[#fbfaf3] px-4 py-2.5",
  topLeft: "flex items-center gap-3",
  back: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f] hover:border-[#a4ab8d]",
  title: "flex items-center gap-2 text-sm font-medium text-[#252721]",
  actions: "flex items-center gap-2",
  actionBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f] hover:border-[#a4ab8d]",
  primaryBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg bg-[#252721] text-white text-[11px] hover:bg-[#3b3d35] disabled:opacity-50 disabled:cursor-not-allowed",
  body: "flex min-h-0 flex-1 overflow-hidden",
  sidebar: "flex w-[280px] min-h-0 shrink-0 flex-col overflow-hidden border-r border-[#e8e7dc] bg-[#f6f5ec]",
  sidebarHeader: "px-3 py-2 text-xs font-semibold text-[#77796f] border-b border-[#e8e7dc]",
  fileList: "git-workspace-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain py-1",
  fileItem: "flex items-center gap-2 px-3 py-[6px] text-[11px] text-[#4a4d44] hover:bg-[#e9e8db] cursor-pointer",
  fileItemActive: "flex items-center gap-2 px-3 py-[6px] text-[11px] text-[#252721] bg-[#e9e8db] font-medium",
  main: "flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden",
  editorHeader: "shrink-0 truncate border-b border-[#e8e7dc] bg-white/50 px-4 py-2 text-[11px] text-[#55584f] flex items-center justify-between",
  editor: "git-workspace-scroll min-h-0 flex-1 overflow-auto overscroll-contain whitespace-pre-wrap bg-[#fbfaf3] p-4 font-mono text-[11px]",
  aiPanel: "flex w-[380px] min-h-0 shrink-0 flex-col overflow-hidden border-l border-[#e8e7dc] bg-[#f6f5ec]",
  aiHeader: "px-3 py-2 border-b border-[#e8e7dc] text-xs font-semibold text-[#77796f] flex items-center gap-2",
  aiMessages: "git-workspace-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3",
  aiInput: "shrink-0 border-t border-[#e8e7dc] p-3",
  aiInputBox: "w-full p-2 text-[11px] rounded-md border border-[#deded1] bg-white/60 resize-none",
  previewHeader: "flex items-center justify-between gap-3 border-b border-[#deded1] px-4 py-2",
  previewButton: "inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-[#deded1] bg-white/70 px-2.5 text-[11px] text-[#55584f] hover:border-[#a4ab8d] disabled:opacity-50",
  previewPrimary: "inline-flex h-[30px] items-center gap-1.5 rounded-lg bg-[#252721] px-2.5 text-[11px] text-white hover:bg-[#3b3d35] disabled:opacity-50",
};

type PreviewStatus = "creating" | "starting" | "running" | "failed" | "stopped" | "expired";

type PreviewSession = {
  id: string;
  sandboxName: string;
  branch: string;
  status: PreviewStatus;
  previewUrl: string | null;
  backendUrl: string | null;
  projectRoot: string | null;
  logs: string;
  error: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const ACTIVE_PREVIEW_STATUSES: PreviewStatus[] = ["creating", "starting", "running"];

type PreviewApiResponse = {
  success: boolean;
  session?: PreviewSession | null;
  message?: string;
};

export function GitWorkspace({ repoId }: { repoId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<any>(null);
  const [files, setFiles] = useState<any[]>([]);
  const [fileSearch, setFileSearch] = useState("");
  const [treeError, setTreeError] = useState("");
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [fileContent, setFileContent] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexed, setIndexed] = useState(false);
  const [pendingChange, setPendingChange] = useState<any>(null);
  const [stagedChanges, setStagedChanges] = useState<Record<string, string>>({});
  const [pushing, setPushing] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSession, setPreviewSession] = useState<PreviewSession | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewNonce, setPreviewNonce] = useState(0);
  const aiScrollRef = useRef<HTMLDivElement>(null);
  const previewLogsRef = useRef<HTMLPreElement>(null);
  const loadedPathRef = useRef<string | null>(null);
  const previewLogs = previewSession?.logs ?? "";
  const activePreviewId = previewSession && ACTIVE_PREVIEW_STATUSES.includes(previewSession.status) ? previewSession.id : null;

  useEffect(() => {
    const el = aiScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [aiMessages, aiLoading]);

  useEffect(() => {
    const el = previewLogsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [previewLogs]);

  const pollPreview = useCallback(async (sessionId: string) => {
    const result = await apiFetch<PreviewApiResponse>(`/api/git-workspace/${encodeURIComponent(repoId)}/preview?sessionId=${encodeURIComponent(sessionId)}`);
    if (result.success) setPreviewSession(result.session ?? null);
  }, [repoId]);

  useEffect(() => {
    if (!previewOpen || !activePreviewId) return;
    const timer = window.setInterval(() => {
      void pollPreview(activePreviewId);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [previewOpen, activePreviewId, pollPreview]);

  const createWorkspace = useCallback(async () => {
    try {
      const result = await apiFetch<any>(`/api/github/repos/${encodeURIComponent(repoId)}/tree`);
      if (result.success) {
        setWorkspace({ id: repoId, branch: result.repo.default_branch, repo: result.repo });
        setFiles(result.files || []);
      } else {
        setTreeError(result.message || "Could not load this repository’s file list.");
      }
    } catch (e) {
      console.error(e);
      setTreeError(e instanceof Error ? e.message : "Could not load this repository’s file list.");
    } finally {
      setLoading(false);
    }
  }, [repoId]);

  useEffect(() => {
    createWorkspace();
  }, [createWorkspace]);

  const loadFile = async (file: { path: string }, options: { force?: boolean } = {}) => {
    const force = options.force === true;
    const sameFile = selectedFile?.path === file.path;
    setSelectedFile(file);

    if (!force && stagedChanges[file.path] !== undefined) {
      setFileContent(stagedChanges[file.path]);
      loadedPathRef.current = null;
      return;
    }

    // Re-clicking the file that is already open is a no-op — its content is already in the editor,
    // so there is no reason to hit the backend again.
    if (!force && sameFile && loadedPathRef.current === file.path) return;

    try {
      const result = await apiFetch<any>(`/api/github/repos/${encodeURIComponent(repoId)}/file?path=${encodeURIComponent(file.path)}&branch=${encodeURIComponent(workspace?.branch || "")}`);
      if (result.success) {
        setFileContent(result.content || "");
        loadedPathRef.current = file.path;
      } else {
        loadedPathRef.current = null;
      }
    } catch (e) {
      loadedPathRef.current = null;
      console.error(e);
    }
  };

  const visibleFiles = files.filter((file) => file.path.toLowerCase().includes(fileSearch.trim().toLowerCase()));

  const scrollPaneWithWheel = (event: WheelEvent<HTMLDivElement>) => {
    const pane = event.currentTarget;
    const verticalDelta = Math.max(-240, Math.min(240, event.deltaY));
    const horizontalDelta = Math.max(-240, Math.min(240, event.deltaX));
    if (verticalDelta === 0 && horizontalDelta === 0) return;
    event.preventDefault();
    event.stopPropagation();
    pane.scrollTop = Math.max(0, Math.min(pane.scrollTop + verticalDelta, pane.scrollHeight - pane.clientHeight));
    pane.scrollLeft = Math.max(0, Math.min(pane.scrollLeft + horizontalDelta, pane.scrollWidth - pane.clientWidth));
  };

  const indexRepo = async () => {
    if (indexing) return;
    const hadSuccessfulIndex = indexed;
    setIndexing(true);
    try {
      const result = await apiFetch<any>(`/api/github/repos/${encodeURIComponent(repoId)}/rag/index`, {
        method: "POST",
        body: JSON.stringify({ maxFiles: 200 }),
      });
      if (result.success) {
        setIndexed(true);
        const skipped = Number(result.filesSkippedBinary || 0);
        const skippedNote = skipped > 0 ? ` Skipped ${skipped} binary file(s).` : "";
        setAiMessages((prev) => [...prev, { role: "assistant", content: `Index complete: ${result.files || result.filesIndexed || 0} files and ${result.chunks || 0} code chunks are available to AI.${skippedNote}` }]);
      } else {
        const reason = result.message || "The repository index could not be updated.";
        const message = hadSuccessfulIndex
          ? `Re-index failed: ${reason}. Your previous complete index is still available, but repository changes since then may be missing from RAG context.`
          : `Index failed: ${reason}. Repository-wide RAG context is unavailable; AI can still read the file you selected, but may miss related files.`;
        setAiMessages((prev) => [...prev, { role: "assistant", content: message }]);
      }
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Unknown error";
      const message = hadSuccessfulIndex
        ? `Re-index failed: ${reason}. Your previous complete index is still available, but repository changes since then may be missing from RAG context.`
        : `Index failed: ${reason}. Repository-wide RAG context is unavailable; AI can still read the file you selected, but may miss related files.`;
      setAiMessages((prev) => [...prev, { role: "assistant", content: message }]);
    } finally {
      setIndexing(false);
    }
  };

  const askAI = async () => {
    if (!aiPrompt.trim() || aiLoading) return;
    const prompt = aiPrompt.trim();
    const history = aiMessages.map((msg) => ({ role: msg.role, content: msg.content }));
    setAiPrompt("");
    setAiMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setAiLoading(true);
    try {
      const result = await apiFetch<any>(`/api/git-workspace/${encodeURIComponent(repoId)}/ai/chat`, {
        method: "POST",
        body: JSON.stringify({
          message: prompt,
          history,
          filePath: selectedFile?.path,
          fileContent: selectedFile ? stagedChanges[selectedFile.path] ?? fileContent : undefined,
        }),
      });
      if (result.success && result.mode === "edit" && result.updatedContent) {
        setPendingChange({
          filePath: result.filePath ?? selectedFile?.path,
          originalContent: result.originalContent ?? (selectedFile ? stagedChanges[selectedFile.path] ?? fileContent : ""),
          proposedContent: result.updatedContent,
        });
        setShowDiff(true);
        setAiMessages((prev) => [...prev, { role: "assistant", content: "I've proposed changes. Review the diff and apply to stage them for pushing." }]);
      } else if (result.success) {
        setAiMessages((prev) => [...prev, { role: "assistant", content: result.answer || result.message || "I'm not sure how to respond to that." }]);
      } else {
        setAiMessages((prev) => [...prev, { role: "assistant", content: result.message || "Something went wrong." }]);
      }
    } catch (e) {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "Error occurred while generating a response." }]);
    } finally {
      setAiLoading(false);
    }
  };

  const applyPendingChange = () => {
    if (!pendingChange) return;
    setStagedChanges((prev) => ({ ...prev, [pendingChange.filePath]: pendingChange.proposedContent }));
    setAiMessages((prev) => [...prev, { role: "assistant", content: `Applied changes to ${pendingChange.filePath}. Ready to push.` }]);
    setPendingChange(null);
    setShowDiff(false);
    if (selectedFile?.path === pendingChange.filePath) {
      setFileContent(pendingChange.proposedContent);
    }
  };

  const rejectPendingChange = () => {
    setPendingChange(null);
    setShowDiff(false);
    setAiMessages((prev) => [...prev, { role: "assistant", content: "Changes rejected." }]);
  };

  const pushChanges = async () => {
    const changes = Object.entries(stagedChanges).map(([path, content]) => ({ path, content }));
    if (changes.length === 0) {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "No staged changes to push. Ask AI to modify a file and apply the changes first." }]);
      return;
    }
    if (pushing) return;
    setPushing(true);
    try {
      const result = await apiFetch<any>(`/api/git-workspace/${encodeURIComponent(repoId)}/push`, {
        method: "POST",
        body: JSON.stringify({ changes, branch: workspace?.branch }),
      });
      if (result.success) {
        setAiMessages((prev) => [...prev, { role: "assistant", content: `Pushed ${changes.length} file(s) to ${result.branch || workspace?.branch}. Commit: ${result.commitSha?.slice(0, 7)}` }]);
        setStagedChanges({});
      } else {
        setAiMessages((prev) => [...prev, { role: "assistant", content: result.message || "Push failed." }]);
      }
    } catch (e) {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "Error occurred while pushing changes." }]);
    } finally {
      setPushing(false);
    }
  };

  const openPreview = async () => {
    setPreviewOpen(true);
    setPreviewError("");
    setPreviewLoading(true);
    try {
      const result = await apiFetch<PreviewApiResponse>(`/api/git-workspace/${encodeURIComponent(repoId)}/preview`);
      if (result.success) setPreviewSession(result.session ?? null);
      else setPreviewError(result.message || "Could not load preview status.");
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not load preview status.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const startPreview = async () => {
    if (previewLoading) return;
    setPreviewLoading(true);
    setPreviewError("");
    try {
      const result = await apiFetch<PreviewApiResponse>(`/api/git-workspace/${encodeURIComponent(repoId)}/preview`, {
        method: "POST",
        body: JSON.stringify({ branch: workspace?.branch }),
      });
      if (result.success) setPreviewSession(result.session ?? null);
      else setPreviewError(result.message || "Could not start the preview.");
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not start the preview.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const stopPreview = async () => {
    if (!previewSession || previewLoading) return;
    setPreviewLoading(true);
    try {
      const result = await apiFetch<PreviewApiResponse>(`/api/git-workspace/${encodeURIComponent(repoId)}/preview?sessionId=${encodeURIComponent(previewSession.id)}`, {
        method: "DELETE",
      });
      if (result.success) setPreviewSession(result.session ?? null);
      else setPreviewError(result.message || "Could not stop the preview.");
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not stop the preview.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreviewOpen(false);
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100dvh-105px)] min-h-0 items-center justify-center max-[850px]:h-[calc(100dvh-88px)] max-[560px]:h-[calc(100dvh-82px)]">
        <LoaderCircle className="animate-spin" size={24} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          <button onClick={() => router.push("/dashboard/git")} className={styles.back}>
            <ArrowLeft size={14} />
            Back to Git Control
          </button>
          <div className={styles.title}>
            <GitBranch size={16} />
            <span>{workspace?.repo?.full_name || "Repository Workspace"}</span>
          </div>
        </div>
        <div className={styles.actions}>
          <button className={styles.actionBtn} onClick={indexRepo} disabled={indexing}>
            {indexing ? <LoaderCircle size={14} className="animate-spin" /> : <Database size={14} />}
            {indexing ? "Indexing..." : indexed ? "Re-index" : "Index for AI"}
          </button>
          <button className={styles.actionBtn} onClick={() => router.push(`/dashboard/commits?repo=${encodeURIComponent(repoId)}`)}>
            <GitCommitHorizontal size={14} />
            Find Commit
          </button>
          <button className={styles.actionBtn} onClick={() => router.push(`/dashboard/git/${repoId}/idea`)}>
            <MessageSquare size={14} />
            New Session
          </button>
          <button className={styles.actionBtn} onClick={openPreview}>
            <MonitorPlay size={14} />
            Preview
          </button>
          <button className={styles.primaryBtn} onClick={pushChanges} disabled={pushing || Object.keys(stagedChanges).length === 0}>
            {pushing ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
            {pushing ? "Pushing..." : `Push Changes${Object.keys(stagedChanges).length > 0 ? ` (${Object.keys(stagedChanges).length})` : ""}`}
          </button>
        </div>
      </div>
      <div className={styles.body}>
        <div className={styles.sidebar}>
          <div className="border-b border-[#e8e7dc] p-3">
            <div className="text-xs font-semibold text-[#77796f]">Files ({files.length})</div>
            <input
              type="search"
              value={fileSearch}
              onChange={(event) => setFileSearch(event.target.value)}
              placeholder="Search files and folders…"
              aria-label="Search repository files"
              className="mt-2 w-full rounded-md border border-[#deded1] bg-white/70 px-2 py-1.5 text-[11px] text-[#4a4d44] outline-none focus:border-[#a4ab8d]"
            />
          </div>
          <div className={styles.fileList} onWheel={scrollPaneWithWheel}>
            {visibleFiles.map((file) => (
              <div key={file.path} className={selectedFile?.path === file.path ? styles.fileItemActive : styles.fileItem} onClick={() => loadFile(file)}>
                <FileCode2 size={14} />
                <span className="truncate">{file.path}{stagedChanges[file.path] !== undefined ? " *" : ""}</span>
              </div>
            ))}
            {treeError && <p role="alert" className="px-3 py-3 text-[11px] text-[#7a3e2c]">{treeError}</p>}
            {!treeError && files.length === 0 && !loading && <p className="px-3 py-3 text-[11px] text-[#77796f]">No files found in this repository.</p>}
            {!treeError && files.length > 0 && visibleFiles.length === 0 && <p className="px-3 py-3 text-[11px] text-[#77796f]">No files match that search.</p>}
          </div>
        </div>
        <div className={styles.main}>
          <div className={styles.editorHeader}>
            <span>{selectedFile ? selectedFile.path : "Select a file to view"}{selectedFile && stagedChanges[selectedFile.path] !== undefined ? " (staged)" : ""}</span>
            {selectedFile && stagedChanges[selectedFile.path] !== undefined && (
              <button
                onClick={() => {
                  setStagedChanges((prev) => {
                    const next = { ...prev };
                    delete next[selectedFile.path];
                    return next;
                  });
                  loadFile(selectedFile, { force: true });
                }}
                className="text-[10px] text-[#7a3e2c] hover:underline"
              >
                Discard staged
              </button>
            )}
          </div>
          <div className={styles.editor} onWheel={scrollPaneWithWheel}>{fileContent || "// Select a file from the explorer"}</div>
        </div>
        <div className={styles.aiPanel}>
          <div className={styles.aiHeader}>
            <MessageSquare size={14} />
            AI Assistant {indexed && <span className="ml-auto text-[10px] text-[#4d5440]">RAG connected</span>}
          </div>
          <div ref={aiScrollRef} className={styles.aiMessages} data-lenis-prevent>
            {aiMessages.length === 0 && (
              <div className="text-[11px] text-[#666960]">
                1) Click &quot;Index for AI&quot; to let RAG understand this repo
                <br />
                2) Chat about the code, or describe a change to the selected file
                <br />
                3) When AI proposes a change, review the diff, apply, then push
              </div>
            )}
            {aiMessages.map((msg, idx) => (
              <div key={idx} className={msg.role === "user" ? "text-right" : ""}>
                <div className={`rounded-lg p-2 text-[11px] ${msg.role === "user" ? "inline-block max-w-[90%] bg-[#252721] text-white" : "block w-full border border-[#deded1] bg-white text-[#252721]"}`}>
                  {msg.role === "user" ? msg.content : <AiMarkdown content={msg.content} />}
                </div>
              </div>
            ))}
            {aiLoading && (
              <div className="flex items-center gap-2 text-[11px] text-[#666960]">
                <LoaderCircle size={12} className="animate-spin" />
                Thinking...
              </div>
            )}
          </div>
          <div className={styles.aiInput}>
            <textarea
              className={styles.aiInputBox}
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={selectedFile ? `Ask about ${selectedFile.path}, or describe a change...` : "Ask anything about this repo, or describe a change..."}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  askAI();
                }
              }}
            />
            <button onClick={askAI} disabled={aiLoading || !aiPrompt.trim()} className="mt-2 w-full px-3 py-1.5 rounded-md bg-[#252721] text-white text-[11px] hover:bg-[#3b3d35] disabled:opacity-50">
              <Sparkles size={12} className="inline mr-1" />
              Ask AI
            </button>
          </div>
        </div>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Live preview">
          <div className="flex h-[90dvh] w-full max-w-[1200px] flex-col overflow-hidden rounded-lg border border-[#deded1] bg-[#fbfaf3] shadow-xl">
            <div className={styles.previewHeader}>
              <div className="flex min-w-0 items-center gap-2">
                <MonitorPlay size={16} />
                <span className="text-sm font-medium text-[#252721]">Live preview</span>
                {previewSession && (
                  <span className="rounded-full border border-[#deded1] bg-white/60 px-2 py-0.5 text-[10px] text-[#666960]">
                    {previewSession.status}
                    {ACTIVE_PREVIEW_STATUSES.includes(previewSession.status) && (
                      <LoaderCircle size={10} className="ml-1 inline animate-spin" />
                    )}
                  </span>
                )}
              </div>
              <button onClick={closePreview} className="text-[#666960] hover:text-[#252721]" aria-label="Close preview">
                <X size={18} />
              </button>
            </div>

            {previewError && <p role="alert" className="border-b border-[#deded1] px-4 py-2 text-[11px] text-[#7a3e2c]">{previewError}</p>}

            {!previewSession ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <MonitorPlay size={28} className="text-[#77796f]" />
                <div className="text-sm text-[#252721]">Start an isolated sandbox to preview this repository.</div>
                <p className="max-w-[520px] text-[11px] text-[#77796f]">
                  ByteBin clones the connected GitHub repo into Vercel Sandbox, installs dependencies, and serves Vite on 5173. No project code runs on the main server.
                </p>
                <button onClick={startPreview} disabled={previewLoading} className={styles.previewPrimary}>
                  {previewLoading ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />}
                  {previewLoading ? "Starting..." : "Start preview"}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 border-b border-[#deded1] bg-white/50 px-4 py-2">
                  <button onClick={startPreview} disabled={previewLoading} className={styles.previewButton}>
                    {previewLoading ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />}
                    Start / resume
                  </button>
                  <button
                    onClick={() => setPreviewNonce((value) => value + 1)}
                    disabled={previewSession.status !== "running"}
                    className={styles.previewButton}
                  >
                    <RefreshCw size={14} />
                    Refresh view
                  </button>
                  <button onClick={stopPreview} disabled={previewLoading || previewSession.status === "stopped"} className={styles.previewButton}>
                    <Square size={14} />
                    Stop & delete
                  </button>
                  <span className="text-[10px] text-[#77796f]">Branch: {previewSession.branch}</span>
                  {previewSession.previewUrl && (
                    <a
                      href={previewSession.previewUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="ml-auto inline-flex items-center gap-1 text-[10px] text-[#4d5440] hover:underline"
                    >
                      Open in new tab
                      <MonitorPlay size={12} />
                    </a>
                  )}
                </div>

                {previewSession.error && <p role="alert" className="border-b border-[#deded1] px-4 py-2 text-[11px] text-[#7a3e2c]">{previewSession.error}</p>}

                <div className="grid min-h-0 flex-1 grid-cols-1 gap-px bg-[#deded1] lg:grid-cols-2">
                  <div className="flex min-h-0 flex-col bg-[#fbfaf3]">
                    <div className="border-b border-[#deded1] px-3 py-1 text-[11px] text-[#666960]">Preview</div>
                    <div className="min-h-0 flex-1 bg-white">
                      {previewSession.status === "running" && previewSession.previewUrl ? (
                        <iframe
                          key={`${previewSession.id}-${previewNonce}`}
                          src={previewSession.previewUrl}
                          title="Repository preview"
                          className="h-full w-full border-0"
                          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center px-6 text-center text-[11px] text-[#77796f]">
                          {ACTIVE_PREVIEW_STATUSES.includes(previewSession.status)
                            ? "Cloning, installing dependencies, and starting the app…"
                            : "The preview is not running. Start it to see the app here."}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex min-h-0 flex-col bg-[#fbfaf3]">
                    <div className="border-b border-[#deded1] px-3 py-1 text-[11px] text-[#666960]">Logs</div>
                    <pre ref={previewLogsRef} data-lenis-prevent className="git-workspace-scroll min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-3 font-mono text-[10px] text-[#4a4d44]">
                      {previewSession.logs || "No logs yet."}
                    </pre>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[#deded1] px-4 py-2 text-[10px] text-[#77796f]">
                  <span>Sandbox: {previewSession.sandboxName}</span>
                  {previewSession.projectRoot && <span>Project: {previewSession.projectRoot}</span>}
                  {previewSession.backendUrl && (
                    <a href={previewSession.backendUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:underline">
                      Backend URL
                    </a>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showDiff && pendingChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex h-[90dvh] w-full max-w-[1200px] flex-col rounded-lg border border-[#deded1] bg-[#fbfaf3] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#deded1] px-4 py-2">
              <div className="text-sm font-medium text-[#252721]">Diff: {pendingChange.filePath}</div>
              <button onClick={rejectPendingChange} className="text-[#666960] hover:text-[#252721]">
                <X size={18} />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-px bg-[#deded1]">
              <div className="flex min-h-0 flex-col bg-[#fbfaf3]">
                <div className="border-b border-[#deded1] px-3 py-1 text-[11px] text-[#666960]">Original</div>
                <div className="git-workspace-scroll min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-3 font-mono text-[10px]">{pendingChange.originalContent}</div>
              </div>
              <div className="flex min-h-0 flex-col bg-[#fbfaf3]">
                <div className="border-b border-[#deded1] px-3 py-1 text-[11px] text-[#4d5440]">Proposed (RAG-assisted)</div>
                <div className="git-workspace-scroll min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-3 font-mono text-[10px]">{pendingChange.proposedContent}</div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#deded1] px-4 py-2">
              <button onClick={rejectPendingChange} className="rounded-lg border border-[#deded1] px-3 py-1.5 text-[11px] text-[#55584f] hover:border-[#a4ab8d]">Reject</button>
              <button onClick={applyPendingChange} className="rounded-lg bg-[#252721] px-3 py-1.5 text-[11px] text-white hover:bg-[#3b3d35]">Apply Changes & Stage</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
