"use client";

import { useState } from "react";
import NextImage from "next/image";
import { Eye, EyeOff, FolderGit2, LoaderCircle, Search, ShieldCheck, UserRound } from "lucide-react";
import { avatarSrc } from "../lib/avatar";
import { useRepoAccess, useSeekingManagement } from "../hooks/useSeekingManagement";

const styles = {
  card: "rounded-[10px] border border-[#deded1] bg-white/25 p-5 max-[600px]:p-[15px]",
  cardHeading:
    "mb-[19px] flex items-center gap-3 [&_h2]:text-sm [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-[10px] [&_p]:text-[#77796f]",
  icon: "grid size-10 shrink-0 place-items-center rounded-full bg-[#efeee3] text-[#292b24]",
  searchWrap: "relative mb-4 max-w-[620px]",
  searchIcon: "pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 text-[#8a8c83]",
  searchInput:
    "h-[38px] w-full rounded-[7px] border border-[#deded1] bg-[#fbfaf3] pl-[38px] pr-3 text-[11px] text-[#383a33] outline-none transition-colors placeholder:text-[#9b9d94] focus:border-[#a4ab8d]",
  empty: "rounded-[10px] border border-dashed border-[#deded1] bg-white/20 px-4 py-10 text-center text-xs text-[#77796f]",
  loading: "flex items-center justify-center gap-2 py-10 text-xs text-[#77796f]",
  error: "mb-3 text-[11px] text-[#8d4437]",
  viewerList: "mb-4 grid max-h-[260px] gap-2 overflow-y-auto pr-1",
  viewer:
    "flex w-full cursor-pointer items-center gap-3 rounded-[9px] border px-3 py-2.5 text-left transition-colors",
  viewerActive: "border-[#a4ab8d] bg-[#f1f4e7]",
  viewerIdle: "border-[#e4e3d8] bg-white/40 hover:border-[#c9cbb8]",
  avatar:
    "grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#deded2] bg-[#efeee3] text-xs font-semibold text-[#30332b] [&_img]:size-full [&_img]:object-cover",
  viewerBody: "grid min-w-0 flex-1 gap-0.5",
  viewerName: "truncate text-xs font-semibold text-[#252721]",
  viewerMeta: "font-mono text-[9px] tracking-[.3px] text-[#8a8c83]",
  viewerState: "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold",
  viewerStateActive: "bg-[#788064] text-white",
  viewerStateIdle: "bg-[#efeee3] text-[#55584f]",
  access: "border-t border-[#e8e7dc] pt-4",
  accessHead: "mb-3 flex flex-wrap items-center justify-between gap-2",
  accessTitle: "grid gap-0.5 [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-[#252721] [&_span]:text-[10px] [&_span]:text-[#77796f]",
  countBadge: "shrink-0 rounded-full bg-[#e8eadf] px-2.5 py-1 text-[9px] font-semibold text-[#4a5a3a]",
  repoList: "grid gap-2",
  repo: "flex items-center justify-between gap-3 rounded-[8px] border border-[#e8e7dc] bg-white/50 px-3 py-2.5",
  repoLeft: "flex min-w-0 items-center gap-2",
  repoIcon: "grid size-7 shrink-0 place-items-center rounded-md border border-[#deded2] bg-white/60 text-[#55584f]",
  repoBody: "grid min-w-0 gap-0.5",
  repoName: "truncate text-[11px] font-semibold text-[#33352e]",
  repoCode: "truncate font-mono text-[9px] text-[#8a8c83]",
  repoRight: "flex shrink-0 items-center gap-2",
  stateLabel: "inline-flex items-center gap-1 text-[9px] font-semibold",
  stateOn: "text-[#4a6a3d]",
  stateOff: "text-[#8d4437]",
  switchButton:
    "relative inline-flex h-[22px] w-[38px] shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-wait disabled:opacity-55",
  switchOn: "border-[#788064] bg-[#788064]",
  switchOff: "border-[#cfcfc2] bg-[#e8e7dc]",
  knob: "absolute top-1/2 size-[16px] -translate-y-1/2 rounded-full bg-white shadow-[0_1px_2px_#0002] transition-all",
  knobOn: "left-[19px]",
  knobOff: "left-[2px]",
};

export function SeekingManagementPanel() {
  const { viewers, isPending, toggle } = useSeekingManagement();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = viewers.find((viewer) => viewer.id === selectedId) ?? null;
  const { data: accessData, isPending: accessPending } = useRepoAccess(selectedId);

  const query = search.trim().toLowerCase();
  const filtered = viewers.filter(
    (viewer) =>
      !query ||
      viewer.name.toLowerCase().includes(query) ||
      viewer.merchantCode.toLowerCase().includes(query),
  );

  const repos = accessData && accessData.success ? accessData.repos : [];
  const visibleCount = repos.filter((repo) => repo.allowed).length;
  const toggleError =
    toggle.data && !toggle.data.success && toggle.variables?.viewerId === selected?.id
      ? toggle.data.message
      : "";

  return (
    <section className={styles.card}>
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <ShieldCheck size={19} />
        </span>
        <div>
          <h2>Seeking Management</h2>
          <p>Choose a connected user, then turn any of your repos off so they can no longer see it.</p>
        </div>
      </div>

      <div className={styles.searchWrap}>
        <Search className={styles.searchIcon} size={15} />
        <input
          className={styles.searchInput}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search connected users by name or merchant code…"
          aria-label="Search connected users"
        />
      </div>

      {isPending ? (
        <p className={styles.loading}>
          <LoaderCircle size={14} className="animate-spin" />
          Loading connected users…
        </p>
      ) : viewers.length === 0 ? (
        <p className={styles.empty}>
          No accepted connections yet. Once someone accepts your request, they will appear here.
        </p>
      ) : filtered.length === 0 ? (
        <p className={styles.empty}>No connected user matches “{search.trim()}”.</p>
      ) : (
        <div className={styles.viewerList}>
          {filtered.map((viewer) => {
            const active = viewer.id === selectedId;
            return (
              <button
                key={viewer.id}
                type="button"
                className={`${styles.viewer} ${active ? styles.viewerActive : styles.viewerIdle}`}
                onClick={() => setSelectedId(active ? null : viewer.id)}
              >
                <span className={styles.avatar}>
                  {viewer.avatarUrl ? (
                    <NextImage src={avatarSrc(viewer.avatarUrl, 72)} alt="" width={36} height={36} unoptimized />
                  ) : viewer.name ? (
                    viewer.name.charAt(0).toUpperCase()
                  ) : (
                    <UserRound size={15} />
                  )}
                </span>
                <span className={styles.viewerBody}>
                  <strong className={styles.viewerName}>{viewer.name}</strong>
                  <span className={styles.viewerMeta}>{viewer.merchantCode}</span>
                </span>
                <span className={`${styles.viewerState} ${active ? styles.viewerStateActive : styles.viewerStateIdle}`}>
                  {active ? "Managing" : "Manage"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div className={styles.access}>
          <div className={styles.accessHead}>
            <div className={styles.accessTitle}>
              <strong>{selected.name}’s access</strong>
              <span>Toggle a repo off to hide it from this user.</span>
            </div>
            <span className={styles.countBadge}>
              {visibleCount} of {repos.length} visible
            </span>
          </div>

          {toggleError && <p className={styles.error}>{toggleError}</p>}

          {accessPending ? (
            <p className={styles.loading}>
              <LoaderCircle size={14} className="animate-spin" />
              Loading repos…
            </p>
          ) : repos.length === 0 ? (
            <p className={styles.empty}>You have no repos to manage yet.</p>
          ) : (
            <div className={styles.repoList}>
              {repos.map((repo) => {
                const busy =
                  toggle.isPending &&
                  toggle.variables?.viewerId === selected.id &&
                  toggle.variables?.projectId === repo.id;

                return (
                  <div key={repo.id} className={styles.repo}>
                    <div className={styles.repoLeft}>
                      <span className={styles.repoIcon}>
                        <FolderGit2 size={13} />
                      </span>
                      <span className={styles.repoBody}>
                        <span className={styles.repoName}>{repo.name}</span>
                        <span className={styles.repoCode}>{repo.titleCode || `Bytebin/${repo.name}`}</span>
                      </span>
                    </div>
                    <div className={styles.repoRight}>
                      <span className={`${styles.stateLabel} ${repo.allowed ? styles.stateOn : styles.stateOff}`}>
                        {repo.allowed ? <Eye size={11} /> : <EyeOff size={11} />}
                        {repo.allowed ? "Visible" : "Hidden"}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={repo.allowed}
                        aria-label={`${repo.allowed ? "Hide" : "Show"} ${repo.name} for ${selected.name}`}
                        className={`${styles.switchButton} ${repo.allowed ? styles.switchOn : styles.switchOff}`}
                        disabled={toggle.isPending}
                        onClick={() =>
                          toggle.mutate({
                            viewerId: selected.id,
                            projectId: repo.id,
                            allowed: !repo.allowed,
                          })
                        }
                      >
                        {busy ? (
                          <LoaderCircle size={12} className="mx-auto animate-spin text-[#55584f]" />
                        ) : (
                          <span className={`${styles.knob} ${repo.allowed ? styles.knobOn : styles.knobOff}`} />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
