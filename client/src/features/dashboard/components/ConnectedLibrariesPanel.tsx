"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderGit2, LoaderCircle } from "lucide-react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthUser } from "@/lib/store/auth-slice";
import { useConnectionRequests } from "../hooks/useConnectionRequests";
import { useLibrary } from "../hooks/useLibrary";
import type { LibraryRepo } from "../api/repo";

const styles = {
  card: "rounded-[14px] border border-[#deded1] bg-white/30 p-6 shadow-[0_1px_0_#fff6] max-[600px]:p-4",
  heading: "mb-5 flex items-center gap-3",
  iconWrap: "grid size-11 shrink-0 place-items-center rounded-full border border-[#deded2] bg-white/50 text-[#3b3d37]",
  headingText: "grid gap-0.5 [&_h2]:text-sm [&_h2]:font-semibold [&_p]:text-[10px] [&_p]:text-[#77796f]",
  empty: "rounded-[10px] border border-dashed border-[#deded1] bg-white/20 px-4 py-10 text-center text-xs text-[#77796f]",
  loading: "flex items-center justify-center gap-2 py-10 text-xs text-[#77796f]",
  ownerList: "grid gap-3",
  owner: "overflow-hidden rounded-[12px] border border-[#deded1] bg-white/40 transition-colors hover:border-[#c9cbb8]",
  ownerHead: "flex items-center gap-3 px-4 py-3",
  avatar: "grid size-9 shrink-0 place-items-center rounded-full border border-[#deded2] bg-[#efeee3] text-xs font-semibold text-[#30332b]",
  ownerBody: "grid min-w-0 flex-1 gap-0.5",
  ownerName: "text-xs font-semibold text-[#252721]",
  ownerMeta: "text-[10px] text-[#77796f]",
  countBadge: "shrink-0 rounded-full bg-[#e8eadf] px-2.5 py-1 text-[9px] font-semibold text-[#4a5a3a]",
  toggleButton:
    "inline-flex h-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-[#d6d5c9] bg-transparent px-3 text-[10px] text-[#393b34] transition-colors hover:border-[#a4ab8d] hover:bg-white/60",
  repoList: "grid gap-2 border-t border-[#e8e7dc] bg-white/20 px-4 py-3",
  repo: "flex items-center justify-between gap-3 rounded-[8px] border border-[#e8e7dc] bg-white/50 px-3 py-2 transition-colors hover:border-[#c9cbb8]",
  repoLeft: "flex min-w-0 items-center gap-2",
  repoIcon: "grid size-7 shrink-0 place-items-center rounded-md border border-[#deded2] bg-white/60 text-[#55584f]",
  repoName: "truncate text-[11px] font-semibold text-[#33352e]",
  repoStatus: "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold",
  repoStatusHas: "bg-[#e3ecdc] text-[#4a6a3d]",
  repoStatusEmpty: "bg-[#f1ead2] text-[#806a2f]",
  viewButton:
    "inline-flex h-[28px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#252721] bg-[#252721] px-3 text-[10px] text-white transition-colors hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-45",
};

export function ConnectedLibrariesPanel() {
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const { outgoing, isPending: requestsPending } = useConnectionRequests();
  const { repos, loading: libraryLoading } = useLibrary();
  const acceptedOwners = outgoing.filter((request) => request.status === "accepted").map((request) => request.user);
  const shared = (repos ?? []).filter((repo) => repo.ownerId && repo.ownerId !== user?.id);

  const [openOwnerIds, setOpenOwnerIds] = useState<Set<string>>(new Set());
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!initialized && acceptedOwners.length > 0) {
      setOpenOwnerIds(new Set([acceptedOwners[0].id]));
      setInitialized(true);
    }
  }, [acceptedOwners, initialized]);

  if (requestsPending || libraryLoading) {
    return (
      <section className={styles.card}>
        <div className={styles.loading}>
          <LoaderCircle size={14} className="animate-spin" />
          Loading connected libraries…
        </div>
      </section>
    );
  }

  if (acceptedOwners.length === 0) {
    return (
      <section className={styles.card}>
        <div className={styles.heading}>
          <span className={styles.iconWrap}>
            <FolderGit2 size={19} />
          </span>
          <div className={styles.headingText}>
            <h2>Connected libraries</h2>
            <p>Merchant-code owners who accepted your request will appear here.</p>
          </div>
        </div>
        <p className={styles.empty}>No accepted connections yet.</p>
      </section>
    );
  }

  const openOwners = openOwnerIds;

  return (
    <section className={styles.card}>
      <div className={styles.heading}>
        <span className={styles.iconWrap}>
          <FolderGit2 size={19} />
        </span>
        <div className={styles.headingText}>
          <h2>Connected libraries</h2>
          <p>Choose a connected merchant-code owner to browse their repos.</p>
        </div>
      </div>

      <div className={styles.ownerList}>
        {acceptedOwners.map((owner) => {
          const ownerRepos = shared.filter((repo) => repo.ownerId === owner.id);
          const isOpen = openOwners.has(owner.id);

          return (
            <div key={owner.id} className={styles.owner}>
              <div className={styles.ownerHead}>
                <span className={styles.avatar}>{owner.name.charAt(0).toUpperCase()}</span>
                <div className={styles.ownerBody}>
                  <strong className={styles.ownerName}>{owner.name}</strong>
                  <span className={styles.ownerMeta}>Merchant code {owner.merchantCode}</span>
                </div>
                <span className={styles.countBadge}>
                  {ownerRepos.length} {ownerRepos.length === 1 ? "repo" : "repos"}
                </span>
                <button
                  type="button"
                  className={styles.toggleButton}
                  onClick={() =>
                    setOpenOwnerIds((current) => {
                      const next = new Set(current);
                      if (next.has(owner.id)) next.delete(owner.id);
                      else next.add(owner.id);
                      return next;
                    })
                  }
                >
                  {isOpen ? "Hide" : "View repos"}
                </button>
              </div>

              {isOpen && (
                <div className={styles.repoList}>
                  {ownerRepos.length === 0 ? (
                    <p className={styles.empty}>There is no repo {owner.name} has to see right now.</p>
                  ) : (
                    ownerRepos.map((repo) => (
                      <div key={repo.id} className={styles.repo}>
                        <div className={styles.repoLeft}>
                          <span className={styles.repoIcon}>
                            <FolderGit2 size={13} />
                          </span>
                          <span className={styles.repoName}>{repo.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`${styles.repoStatus} ${repo.hasCode ? styles.repoStatusHas : styles.repoStatusEmpty}`}
                          >
                            {repo.hasCode ? "Has code" : "No code"}
                          </span>
                          <button
                            type="button"
                            className={styles.viewButton}
                            onClick={() => router.push(`/code/${repo.id}`)}
                            disabled={!repo.hasCode}
                          >
                            View code
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
