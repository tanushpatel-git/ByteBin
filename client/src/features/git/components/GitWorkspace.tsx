"use client";

import { useCallback, useEffect, useState, type WheelEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileCode2,
  GitBranch,
  LoaderCircle,
  MessageSquare,
  Upload,
} from "lucide-react";
import { apiFetch } from "@/lib/http/api-client";

const styles = {
  container: "flex h-[calc(100dvh-105px)] min-h-0 flex-col overflow-hidden bg-[#fbfaf3] max-[850px]:h-[calc(100dvh-88px)] max-[560px]:h-[calc(100dvh-82px)]",
  topBar: "sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-[#deded1] bg-[#fbfaf3] px-4 py-2.5",
  topLeft: "flex items-center gap-3",
  back: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f] hover:border-[#a4ab8d]",
  title: "flex items-center gap-2 text-sm font-medium text-[#252721]",
  actions: "flex items-center gap-2",
  actionBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f] hover:border-[#a4ab8d]",
  primaryBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg bg-[#252721] text-white text-[11px] hover:bg-[#3b3d35]",
  body: "flex min-h-0 flex-1 overflow-hidden",
  sidebar: "flex w-[280px] min-h-0 shrink-0 flex-col overflow-hidden border-r border-[#e8e7dc] bg-[#f6f5ec]",
  sidebarHeader: "px-3 py-2 text-xs font-semibold text-[#77796f] border-b border-[#e8e7dc]",
  fileList: "git-workspace-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain py-1",
  fileItem: "flex items-center gap-2 px-3 py-[6px] text-[11px] text-[#4a4d44] hover:bg-[#e9e8db] cursor-pointer",
  main: "flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden",
  editorHeader: "shrink-0 truncate border-b border-[#e8e7dc] bg-white/50 px-4 py-2 text-[11px] text-[#55584f]",
  editor: "git-workspace-scroll min-h-0 flex-1 overflow-auto overscroll-contain whitespace-pre-wrap bg-[#fbfaf3] p-4 font-mono text-[11px]",
  aiPanel: "flex w-[380px] min-h-0 shrink-0 flex-col overflow-hidden border-l border-[#e8e7dc] bg-[#f6f5ec]",
  aiHeader: "px-3 py-2 border-b border-[#e8e7dc] text-xs font-semibold text-[#77796f] flex items-center gap-2",
  aiMessages: "min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3",
  aiInput: "shrink-0 border-t border-[#e8e7dc] p-3",
  aiInputBox: "w-full p-2 text-[11px] rounded-md border border-[#deded1] bg-white/60 resize-none",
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

  const loadFile = async (file: any) => {
    setSelectedFile(file);
    try {
      const result = await apiFetch<any>(`/api/github/repos/${encodeURIComponent(repoId)}/file?path=${encodeURIComponent(file.path)}&branch=${encodeURIComponent(workspace?.branch || "")}`);
      if (result.success) {
        setFileContent(result.content || "");
      }
    } catch (e) {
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

  const askAI = async () => {
    if (!aiPrompt.trim() || aiLoading) return;
    const prompt = aiPrompt;
    setAiPrompt("");
    setAiMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setAiLoading(true);
    try {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "AI code editing is not connected yet. Your repository is safely opened in read-only mode; no changes have been made." }]);
    } catch (e) {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "Error occurred" }]);
    } finally {
      setAiLoading(false);
    }
  };

  const pushChanges = async () => {
    try {
      setAiMessages((prev) => [...prev, { role: "assistant", content: "There are no approved changes to push yet. AI editing and Git publishing are not connected." }]);
    } catch (e) {
      console.error(e);
    }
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
          <button className={styles.actionBtn} onClick={() => router.push(`/dashboard/git/${repoId}/idea`)}>
            <MessageSquare size={14} />
            New Session
          </button>
          <button className={styles.primaryBtn} onClick={pushChanges}>
            <Upload size={14} />
            Push Changes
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
              <div key={file.path} className={styles.fileItem} onClick={() => loadFile(file)}>
                <FileCode2 size={14} />
                <span className="truncate">{file.path}</span>
              </div>
            ))}
            {treeError && <p role="alert" className="px-3 py-3 text-[11px] text-[#7a3e2c]">{treeError}</p>}
            {!treeError && files.length === 0 && !loading && <p className="px-3 py-3 text-[11px] text-[#77796f]">No files found in this repository.</p>}
            {!treeError && files.length > 0 && visibleFiles.length === 0 && <p className="px-3 py-3 text-[11px] text-[#77796f]">No files match that search.</p>}
          </div>
        </div>
        <div className={styles.main}>
          <div className={styles.editorHeader}>
            {selectedFile ? selectedFile.path : "Select a file to view"}
          </div>
          <div className={styles.editor} onWheel={scrollPaneWithWheel}>{fileContent || "// Select a file from the explorer"}</div>
        </div>
        <div className={styles.aiPanel}>
          <div className={styles.aiHeader}>
            <MessageSquare size={14} />
            AI Assistant
          </div>
          <div className={styles.aiMessages}>
            {aiMessages.map((msg, idx) => (
              <div key={idx} className={msg.role === "user" ? "text-right" : ""}>
                <div className={`inline-block max-w-[90%] p-2 rounded-lg text-[11px] ${msg.role === "user" ? "bg-[#252721] text-white" : "bg-white border border-[#deded1] text-[#252721]"}`}>
                  {msg.content}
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
              placeholder="Ask AI to modify the code..."
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  askAI();
                }
              }}
            />
            <button onClick={askAI} disabled={aiLoading || !aiPrompt.trim()} className="mt-2 w-full px-3 py-1.5 rounded-md bg-[#252721] text-white text-[11px] hover:bg-[#3b3d35] disabled:opacity-50">
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
