"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Copy, Eye, FolderGit2, LoaderCircle, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useToast } from "@/lib/store/useToast";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthUser } from "@/lib/store/auth-slice";
import { type LibraryRepo, type LibrarySubFile } from "../api/repo";
import { useCreateRepo } from "../hooks/useCreateRepo";
import { useDeleteRepo } from "../hooks/useDeleteRepo";
import { useLibrary } from "../hooks/useLibrary";

type CreatedRepo = {
  message: string;
  titleCode?: string;
  url?: string;
  projectId?: string;
  mainFileName: string;
  mainDescription: string;
  subFileName: string;
  subDescription: string;
};
const styles = {
  libraryPage: "mx-auto max-w-[1060px] px-0 pb-8 pt-2 text-[#252721] max-[600px]:pt-1",
  pageHead: "flex flex-wrap items-start justify-between gap-x-4 gap-y-2",
  count:
    "mt-2 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#deded1] bg-white/40 px-3 py-1.5 text-[11px] font-medium text-[#4a4d44]",
  countDot: "size-[7px] rounded-full bg-[#788064]",
  heading:
    "mb-5 [&>p]:mb-[5px] [&>p]:text-[10px] [&>p]:font-semibold [&>p]:tracking-[.55px] [&>p]:text-[#77796f] [&>h1]:text-[clamp(27px,3vw,36px)] [&>h1]:font-medium [&>h1]:leading-[1.15] [&>h1]:tracking-[-1.3px] [&>span]:mt-[7px] [&>span]:block [&>span]:text-xs [&>span]:text-[#74776d]",
  toolbar: "mt-[13px] flex items-center gap-3 max-[600px]:flex-wrap",
  searchWrap: "relative flex-1 min-w-[220px]",
  searchIcon: "pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 text-[#8a8c83]",
  searchInput:
    "h-[40px] w-full rounded-lg border border-[#deded1] bg-white/25 pl-[38px] pr-3 text-xs text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  addButton:
    "inline-flex h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#252721] bg-[#252721] px-4 text-xs text-white hover:bg-[#3b3d35]",
  refreshButton:
    "inline-flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#deded1] bg-white/25 text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e] disabled:cursor-not-allowed disabled:opacity-55",
  empty:
    "mt-6 rounded-[10px] border border-dashed border-[#deded1] bg-white/25 px-5 py-10 text-center [&>p]:text-xs [&>p]:text-[#77796f] [&>strong]:block [&>strong]:text-sm [&>strong]:font-semibold [&>strong]:text-[#3a3c35]",
  list: "mt-6 grid gap-2",
  item: "overflow-hidden rounded-[10px] border border-[#deded1] bg-white/30 transition-colors hover:border-[#c9cbb8] hover:bg-white/50",
  itemHead: "flex items-center gap-2 px-[14px] py-3",
  itemToggle: "flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left",
  itemIcon: "grid size-9 shrink-0 place-items-center rounded-md border border-[#deded2] bg-white/40 text-[#55584f]",
  itemBody:
    "grid min-w-0 flex-1 gap-1 [&>code]:truncate [&>code]:font-mono [&>code]:text-[10px] [&>code]:text-[#8a8c83] [&>strong]:truncate [&>strong]:text-xs [&>strong]:font-semibold [&>strong]:text-[#33352e]",
  itemMeta: "flex shrink-0 items-center gap-2",
  itemTime: "shrink-0 text-[10px] text-[#8a8c83]",
  chevron: "shrink-0 text-[#8a8c83] transition-transform duration-200",
  chevronOpen: "rotate-180",
  panel: "grid gap-3 border-t border-[#e8e7dc] bg-white/20 px-[14px] py-3.5",
  sectionLabel: "text-[10px] font-semibold tracking-[.45px] text-[#77796f]",
  emptyNote:
    "rounded-md border border-dashed border-[#deded1] bg-white/25 px-3 py-3 text-[11px] text-[#77796f] [&_code]:font-mono [&_code]:text-[10px] [&_code]:text-[#4a4d44]",
  subCard: "grid gap-2 rounded-md border border-[#deded1] bg-white/25 p-3",
  subHead: "flex flex-wrap items-center justify-between gap-2",
  subName: "text-[11px] font-semibold text-[#33352e]",
  subDesc: "text-[10px] text-[#8a8c83]",
  subCode: "inline-flex items-center gap-1.5 [&_code]:font-mono [&_code]:text-[10px] [&_code]:text-[#8a8c83]",
  subMeta: "flex shrink-0 items-center gap-1.5",
  iconButton:
    "grid size-7 shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-[#8a8c83] transition-colors hover:border-[#e2cbc4] hover:bg-[#f7ece9] hover:text-[#8d4437] disabled:cursor-not-allowed disabled:opacity-50",
  addSubForm: "grid gap-2 rounded-md border border-dashed border-[#cfd0c2] bg-white/40 p-3",
  addSubRow: "flex gap-2 max-[600px]:flex-col",
  smallInput:
    "h-[34px] w-full rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-2.5 text-[11px] text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  smallButton:
    "inline-flex h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#252721] bg-[#252721] px-3 text-[11px] text-white hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-55",
  ghostButton:
    "inline-flex h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#d6d5c9] bg-transparent px-3 text-[11px] text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-not-allowed disabled:opacity-55",
  copyButton:
    "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#deded1] bg-white/50 px-[7px] py-[3px] text-[10px] font-medium text-[#55584f] transition-colors hover:border-[#a4ab8d] hover:text-[#33352e]",
  backdrop: "fixed inset-0 z-[100] grid place-items-center bg-[#171916]/45 p-4",
  modal:
    "w-full max-w-[560px] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[12px] border border-[#deded1] bg-[#fbfaf3] p-6 shadow-[0_24px_70px_#0003]",
  modalHead:
    "mb-5 flex items-start justify-between gap-3 [&>div>strong]:block [&>div>strong]:text-base [&>div>strong]:font-semibold [&>div>span]:mt-1.5 [&>div>span]:block [&>div>span]:text-[11px] [&>div>span]:text-[#77796f]",
  closeButton:
    "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-[#55584f] hover:border-[#deded1] hover:bg-[#efeee2]",
  field: "mb-4 grid gap-[7px] [&>span]:text-xs [&>span]:font-semibold",
  input:
    "h-[44px] w-full rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-3 text-xs text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  textarea:
    "min-h-[76px] w-full resize-y rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-3 py-2.5 text-xs leading-[1.5] text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  optional: "ml-1 text-[9px] font-normal text-[#8a8c83]",
  actions: "mt-5 flex justify-end gap-2",
  cancelButton:
    "inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[7px] border border-[#d6d5c9] bg-transparent px-4 text-[11px] text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-not-allowed disabled:opacity-55",
  createButton:
    "inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#252721] bg-[#252721] px-4 text-[11px] text-white hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-55",
  error: "text-[10px] text-[#8d4437]",
  spin: "animate-spin",
  resultWrap: "grid gap-4",
  resultBanner:
    "flex items-center gap-[11px] rounded-[9px] border border-[#cdd6bd] bg-[#f1f4e7] px-[14px] py-3 [&_span]:grid [&_span]:size-7 [&_span]:shrink-0 [&_span]:place-items-center [&_span]:rounded-full [&_span]:bg-[#788064] [&_span]:text-white",
  resultBannerText:
    "grid gap-[3px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-[#3d4433] [&_small]:text-[10px] [&_small]:text-[#6e7561]",
  resultCard: "rounded-[9px] border border-[#deded1] bg-white/30 p-[14px]",
  resultCardHead: "mb-3 flex items-center gap-[9px] text-[#3b3d37] [&>strong]:text-xs [&>strong]:font-semibold",
  resultCardIcon: "grid size-7 shrink-0 place-items-center rounded-md border border-[#deded2] text-[#55584f]",
  resultRow:
    "flex items-baseline justify-between gap-3 border-t border-[#e8e7dc] py-[7px] first:border-t-0 first:pt-0 last:pb-0 [&>small]:text-[10px] [&>small]:text-[#8a8c83] [&>b]:text-right [&>b]:text-[11px] [&>b]:font-medium [&>b]:text-[#33352e]",
  resultUrl:
    "flex items-center gap-2 rounded-md border border-[#deded1] bg-[#fbfaf3] px-[10px] py-2 text-[11px] text-[#4a4d44] [&>span]:shrink-0 [&>span]:text-[10px] [&>span]:text-[#8a8c83] [&_code]:min-w-0 [&_code]:flex-1 [&_code]:truncate [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-[#2f312a]",
};

function formatCreated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * A code id can contain spaces (`Bytebin/my project`), which a shell would split into two arguments.
 * Anything that gets pasted into a terminal — a command hint or the copied value — is quoted first,
 * so `byte push` always receives the code id as a single argument.
 */
function shellCodeId(codeId: string): string {
  return /[\s"\\]/.test(codeId) ? `"${codeId.replace(/(["\\])/g, "\\$1")}"` : codeId;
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

function CopyButton({ value, label, showLabel = false }: { value: string; label: string; showLabel?: boolean }) {
  const [copied, setCopied] = useState(false);

  function copy(event: MouseEvent) {
    event.stopPropagation();
    void copyText(value).then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  }

  return (
    <button type="button" className={styles.copyButton} title={`Copy ${label}`} aria-label={`Copy ${label}`} onClick={copy}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {showLabel ? <span>{copied ? "Copied" : "Copy"}</span> : null}
    </button>
  );
}

export function LibraryPanel() {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const toast = useToast();
  const currentUser = useAppSelector(selectAuthUser);
  const { pending, create } = useCreateRepo();
  const { pending: deleting, remove } = useDeleteRepo();
  const { repos, loading, refreshing, refresh, addRepo, addSubToRepo, removeRepo, removeSubFromRepo } = useLibrary();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [addingSubTo, setAddingSubTo] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [newSubDescription, setNewSubDescription] = useState("");
  const [mainFileName, setMainFileName] = useState("");
  const [mainDescription, setMainDescription] = useState("");
  const [subFileName, setSubFileName] = useState("");
  const [subDescription, setSubDescription] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<CreatedRepo | null>(null);

  function openModal() {
    setMainFileName("");
    setMainDescription("");
    setSubFileName("");
    setSubDescription("");
    setError("");
    setResult(null);
    setOpen(true);
  }

  function closeModal() {
    if (pending) return;
    setOpen(false);
    setError("");
    setResult(null);
  }

  function createAnother() {
    setMainFileName("");
    setMainDescription("");
    setSubFileName("");
    setSubDescription("");
    setError("");
    setResult(null);
  }

  async function createEntry() {
    if (pending) return;

    if (!mainFileName.trim()) {
      setError("Main file name is required.");
      return;
    }

    setError("");

    const input = {
      mainFileName: mainFileName.trim(),
      main_description: mainDescription.trim() || undefined,
      subFileName: subFileName.trim() || undefined,
      sub_description: subDescription.trim() || undefined,
    };

    const response = await create(input);

    if (!response.success) {
      setError(response.message);
      return;
    }

    toast.show(response.message || "Repo created successfully.", "success");

    // A repo's code id is always the MAIN repo's (`Bytebin/<main>`). When this request also created a
    // sub, the response carries the SUB's code id, so trusting it would both mislabel the repo and
    // suffix the sub twice (`Bytebin/<main>/<sub>/<sub>`). Only a main-only create can trust it.
    const codeId = input.subFileName
      ? `Bytebin/${input.mainFileName}`
      : (response.titleCode ?? response.url ?? `Bytebin/${input.mainFileName}`);

    addRepo({
      id: response.projectId ?? `local-${Date.now()}`,
      ownerId: currentUser?.id ?? "",
      ownerName: currentUser?.name ?? "",
      ownerMerchantCode: currentUser?.merchantCode ?? "",
      name: input.mainFileName,
      codeId,
      repoUrl: input.subFileName ? codeId : (response.url ?? codeId),
      hasCode: false,
      subFiles: input.subFileName
        ? [
            {
              id: `${response.projectId ?? codeId}:${input.subFileName}`,
              name: input.subFileName,
              path: input.subFileName,
              description: input.sub_description ?? "",
              codeId: `${codeId}/${input.subFileName}`,
              hasCode: false,
            },
          ]
        : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    setResult({
      message: response.message || "Repo created successfully.",
      titleCode: response.titleCode,
      url: response.url,
      projectId: response.projectId,
      mainFileName: input.mainFileName,
      mainDescription: input.main_description ?? "",
      subFileName: input.subFileName ?? "",
      subDescription: input.sub_description ?? "",
    });
  }

  function openAddSub(repoId: string) {
    setAddingSubTo(repoId);
    setNewSubName("");
    setNewSubDescription("");
  }

  async function addSub(repo: LibraryRepo) {
    if (pending) return;

    const name = newSubName.trim();
    if (!name) {
      toast.show("Sub repo name is required.", "error");
      return;
    }

    const response = await create({
      mainFileName: repo.name,
      subFileName: name,
      sub_description: newSubDescription.trim() || undefined,
    });

    if (!response.success) {
      toast.show(response.message, "error");
      return;
    }

    const sub: LibrarySubFile = {
      id: `${repo.id}:${name}`,
      name,
      path: name,
      description: newSubDescription.trim(),
      codeId: `${repo.codeId}/${name}`,
      hasCode: false,
    };

    addSubToRepo(repo.id, sub);
    setAddingSubTo(null);
    setNewSubName("");
    setNewSubDescription("");
    toast.show(`Sub repo “${name}” added to ${repo.name}.`, "success");
  }

  async function removeMain(repo: LibraryRepo) {
    if (deleting) return;
    if (!window.confirm(`Delete “${repo.name}” and all of its sub repos? This cannot be undone.`)) return;

    const response = await remove({ mainFileName: repo.name });
    if (!response.success) {
      toast.show(response.message, "error");
      return;
    }

    removeRepo(repo.id);
    if (expandedId === repo.id) setExpandedId(null);
    toast.show(response.message || `Deleted “${repo.name}”.`, "success");
  }

  async function removeSub(repo: LibraryRepo, sub: LibrarySubFile) {
    if (deleting) return;
    if (!window.confirm(`Delete sub repo “${sub.name}”? This cannot be undone.`)) return;

    const response = await remove({ mainFileName: repo.name, subFileName: sub.path });
    if (!response.success) {
      toast.show(response.message, "error");
      return;
    }

    removeSubFromRepo(repo.id, sub.id);
    toast.show(response.message || `Deleted sub repo “${sub.name}”.`, "success");
  }

  /** Opens the full-screen code viewer for a repo, preselecting the sub repo the eye was clicked on. */
  function viewCode(repo: LibraryRepo, sub?: LibrarySubFile) {
    const suffix = sub ? `?sub=${encodeURIComponent(sub.name)}` : "";
    router.push(`/code/${repo.id}${suffix}`);
  }

  const repoCount = repos?.length ?? null;
  const query = search.trim().toLowerCase();
  const filtered: LibraryRepo[] = (repos ?? []).filter(
    (repo) => !query || repo.name.toLowerCase().includes(query) || repo.codeId.toLowerCase().includes(query),
  );

  const resultCodeId = result ? (result.titleCode ?? result.url ?? `Bytebin/${result.mainFileName}`) : "";

  return (
    <section className={styles.libraryPage}>
      <header className={styles.pageHead}>
        <div className={styles.heading}>
          <p>YOUR COLLECTION</p>
          <h1>Library</h1>
          <span>Search your saved analyses, or create a new one.</span>
        </div>
        {repoCount !== null && (
          <span className={styles.count}>
            <i className={styles.countDot} />
            {repoCount} {repoCount === 1 ? "repo" : "repos"}
          </span>
        )}
      </header>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search className={styles.searchIcon} size={15} />
          <input
            className={styles.searchInput}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search library…"
            aria-label="Search library"
          />
        </div>
        <button
          className={styles.refreshButton}
          type="button"
          onClick={() => {
            void refresh().then((ok) =>
              toast.show(ok ? "Library refreshed." : "We couldn’t refresh the library.", ok ? "success" : "error"),
            );
          }}
          disabled={loading || refreshing}
          title="Refresh library"
          aria-label="Refresh library"
        >
          <RefreshCw size={15} className={refreshing ? styles.spin : undefined} />
        </button>
        <button className={styles.addButton} type="button" onClick={openModal}>
          <Plus size={15} />
          New entry
        </button>
      </div>

      {loading ? (
        <div className={styles.empty}>
          <p>Loading your library…</p>
        </div>
      ) : filtered.length > 0 ? (
        <ul className={styles.list}>
          {filtered.map((repo) => {
            const isOpen = expandedId === repo.id;

            return (
              <li key={repo.id} className={styles.item}>
                <div className={styles.itemHead}>
                  <button
                    type="button"
                    className={styles.itemToggle}
                    onClick={() => setExpandedId(isOpen ? null : repo.id)}
                    aria-expanded={isOpen}
                  >
                    <span className={styles.itemIcon}>
                      <FolderGit2 size={16} />
                    </span>
                    <div className={styles.itemBody}>
                      <strong>{repo.name}</strong>
                      {repo.ownerId !== currentUser?.id && (
                        <span className="text-[10px] text-[#77796f]">Shared by {repo.ownerName}</span>
                      )}
                      <code>{shellCodeId(repo.codeId)}</code>
                    </div>
                    <ChevronDown size={15} className={`${styles.chevron}${isOpen ? ` ${styles.chevronOpen}` : ""}`} />
                  </button>
                  <div className={styles.itemMeta}>
                    {repo.hasCode ? (
                      <button
                        type="button"
                        className={styles.iconButton}
                        title="View code"
                        aria-label={`View code for ${repo.name}`}
                        onClick={() => viewCode(repo)}
                      >
                        <Eye size={14} />
                      </button>
                    ) : (
                      <CopyButton value={shellCodeId(repo.codeId)} label="code id" />
                    )}
                    {repo.ownerId === currentUser?.id && (
                      <button
                        type="button"
                        className={styles.iconButton}
                        title={`Delete repo ${repo.name}`}
                        aria-label={`Delete repo ${repo.name}`}
                        onClick={() => void removeMain(repo)}
                        disabled={deleting}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <time className={styles.itemTime} dateTime={repo.createdAt}>
                      {formatCreated(repo.createdAt)}
                    </time>
                  </div>
                </div>

                {isOpen && (
                  <div className={styles.panel}>
                    <span className={styles.sectionLabel}>MAIN · {repo.name}</span>
                    <p className={styles.emptyNote}>
                      {repo.hasCode ? "Has code pushed." : "No code pushed yet."} Run <code>byte push {shellCodeId(repo.codeId)}</code> from
                      your project
                      {repo.hasCode ? " to update" : " to add files"}.
                    </p>

                    <span className={styles.sectionLabel}>SUB REPOS{repo.subFiles.length > 0 ? ` · ${repo.subFiles.length}` : ""}</span>

                    {repo.subFiles.length > 0 ? (
                      repo.subFiles.map((sub) => (
                        <div key={sub.id} className={styles.subCard}>
                          <div className={styles.subHead}>
                            <span className={styles.subName}>{sub.name}</span>
                            <span className={styles.subMeta}>
                              <span className={styles.subCode}>
                                <code>{shellCodeId(sub.codeId)}</code>
                                {sub.hasCode ? (
                                  <button
                                    type="button"
                                    className={styles.iconButton}
                                    title="View code"
                                    aria-label={`View code for ${sub.name}`}
                                    onClick={() => viewCode(repo, sub)}
                                  >
                                    <Eye size={13} />
                                  </button>
                                ) : (
                                  <CopyButton value={shellCodeId(sub.codeId)} label="sub code id" />
                                )}
                              </span>
                              {repo.ownerId === currentUser?.id && (
                                <button
                                  type="button"
                                  className={styles.iconButton}
                                  title={`Delete sub repo ${sub.name}`}
                                  aria-label={`Delete sub repo ${sub.name}`}
                                  onClick={() => void removeSub(repo, sub)}
                                  disabled={deleting}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </span>
                          </div>
                          {sub.description && <p className={styles.subDesc}>{sub.description}</p>}
                          <p className={styles.emptyNote}>
                            {sub.hasCode ? "Has code pushed." : "No code pushed yet."} Run <code>byte push {shellCodeId(sub.codeId)}</code>
                            {sub.hasCode ? " to update" : " to add files"}.
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className={styles.emptyNote}>No sub repos yet.</p>
                    )}

                    {addingSubTo === repo.id ? (
                      <div className={styles.addSubForm}>
                        <label className={styles.field}>
                          <span>Sub repo name</span>
                          <input
                            className={styles.smallInput}
                            type="text"
                            value={newSubName}
                            onChange={(event) => setNewSubName(event.target.value)}
                            placeholder="e.g. project1"
                            autoFocus
                          />
                        </label>
                        <label className={styles.field}>
                          <span>
                            Description <em className={styles.optional}>(optional)</em>
                          </span>
                          <input
                            className={styles.smallInput}
                            type="text"
                            value={newSubDescription}
                            onChange={(event) => setNewSubDescription(event.target.value)}
                            placeholder="What lives in this sub repo?"
                          />
                        </label>
                        <div className={styles.addSubRow}>
                          <button className={styles.smallButton} type="button" onClick={() => void addSub(repo)} disabled={pending}>
                            {pending ? <LoaderCircle className={styles.spin} size={13} /> : <Plus size={13} />}
                            {pending ? "Adding…" : "Add sub repo"}
                          </button>
                          <button className={styles.ghostButton} type="button" onClick={() => setAddingSubTo(null)} disabled={pending}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : repo.ownerId === currentUser?.id ? (
                      <button className={styles.ghostButton} type="button" onClick={() => openAddSub(repo.id)} disabled={pending}>
                        <Plus size={13} /> Add sub repo
                      </button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : query ? (
        <div className={styles.empty}>
          <strong>No matches</strong>
          <p>No repos match “{search.trim()}”.</p>
        </div>
      ) : (
        <div className={styles.empty}>
          <strong>Your library is empty</strong>
          <p>Press the plus button to create your first entry.</p>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.18 }}
            onClick={closeModal}
          >
            <motion.div
              className={styles.modal}
              role="dialog"
              aria-modal="true"
              aria-label={result ? "Repo created" : "Create repo"}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.modalHead}>
                <div>
                  {result ? (
                    <>
                      <strong>Repo created</strong>
                      <span>
                        Copy the code id and run <code>byte push</code> to send code.
                      </span>
                    </>
                  ) : (
                    <>
                      <strong>New repo</strong>
                      <span>Name your repo and describe it. Add a sub file if you like.</span>
                    </>
                  )}
                </div>
                <button className={styles.closeButton} type="button" aria-label="Close" onClick={closeModal} disabled={pending}>
                  <X size={15} />
                </button>
              </div>

              {result ? (
                <div className={styles.resultWrap}>
                  <div className={styles.resultBanner}>
                    <span>
                      <Check size={15} />
                    </span>
                    <div className={styles.resultBannerText}>
                      <strong>{result.message}</strong>
                      <small>The repo is now saved in your library.</small>
                    </div>
                  </div>

                  <div className={styles.resultCard}>
                    <div className={styles.resultCardHead}>
                      <span className={styles.resultCardIcon}>
                        <FolderGit2 size={15} />
                      </span>
                      <strong>Main file</strong>
                    </div>
                    <div className={styles.resultRow}>
                      <small>Name</small>
                      <b>{result.mainFileName}</b>
                    </div>
                    <div className={styles.resultRow}>
                      <small>Description</small>
                      <b>{result.mainDescription || "—"}</b>
                    </div>
                  </div>

                  {result.subFileName && (
                    <div className={styles.resultCard}>
                      <div className={styles.resultCardHead}>
                        <span className={styles.resultCardIcon}>
                          <FolderGit2 size={15} />
                        </span>
                        <strong>Sub file</strong>
                      </div>
                      <div className={styles.resultRow}>
                        <small>Name</small>
                        <b>{result.subFileName}</b>
                      </div>
                      <div className={styles.resultRow}>
                        <small>Description</small>
                        <b>{result.subDescription || "—"}</b>
                      </div>
                    </div>
                  )}

                  <div className={styles.resultUrl}>
                    <span>Code id</span>
                    <code>{shellCodeId(resultCodeId)}</code>
                    <CopyButton value={shellCodeId(resultCodeId)} label="code id" showLabel />
                  </div>
                  {result.projectId && (
                    <div className={styles.resultUrl}>
                      <span>Project</span>
                      <code>{result.projectId}</code>
                    </div>
                  )}

                  <div className={styles.actions}>
                    <button className={styles.cancelButton} type="button" onClick={createAnother}>
                      Create another
                    </button>
                    <button className={styles.createButton} type="button" onClick={closeModal}>
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <label className={styles.field}>
                    <span>Main file name</span>
                    <input
                      className={styles.input}
                      type="text"
                      value={mainFileName}
                      onChange={(event) => {
                        setMainFileName(event.target.value);
                        setError("");
                      }}
                      placeholder="e.g. project-alpha"
                      autoFocus
                    />
                  </label>
                  <label className={styles.field}>
                    <span>
                      Main description <em className={styles.optional}>(optional)</em>
                    </span>
                    <textarea
                      className={styles.textarea}
                      value={mainDescription}
                      onChange={(event) => setMainDescription(event.target.value)}
                      placeholder="Describe the main repo…"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>
                      Sub file name <em className={styles.optional}>(optional)</em>
                    </span>
                    <input
                      className={styles.input}
                      type="text"
                      value={subFileName}
                      onChange={(event) => setSubFileName(event.target.value)}
                      placeholder="e.g. src"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>
                      Sub description <em className={styles.optional}>(optional)</em>
                    </span>
                    <textarea
                      className={styles.textarea}
                      value={subDescription}
                      onChange={(event) => setSubDescription(event.target.value)}
                      placeholder="Describe the sub file…"
                    />
                  </label>
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                  <div className={styles.actions}>
                    <button className={styles.cancelButton} type="button" onClick={closeModal} disabled={pending}>
                      Close
                    </button>
                    <button className={styles.createButton} type="button" onClick={() => void createEntry()} disabled={pending}>
                      {pending ? <LoaderCircle className={styles.spin} size={15} /> : null}
                      {pending ? "Creating…" : "Create"}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
