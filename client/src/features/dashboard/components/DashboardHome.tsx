"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  CircleDot,
  Code2,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  Inbox,
  Plus,
  Search,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthUser } from "@/lib/store/auth-slice";
import { useLibrary } from "../hooks/useLibrary";
import { useNotifications } from "../hooks/useNotifications";
import { useConnectionRequests } from "../hooks/useConnectionRequests";
import type { LibraryRepo } from "../api/repo";

const shortcuts = [
  {
    label: "Git Control",
    description: "Connect GitHub and work with AI",
    href: "/dashboard/git",
    icon: GitBranch,
    tone: "bg-[#e8eddf] text-[#536344]",
  },
  {
    label: "Find a commit",
    description: "Search your repository history",
    href: "/dashboard/commits",
    icon: GitCommitHorizontal,
    tone: "bg-[#e9e8f2] text-[#5c5c78]",
  },
  {
    label: "Manage connections",
    description: "Choose who can see your code",
    href: "/dashboard/seeking-control",
    icon: UsersRound,
    tone: "bg-[#f1e9df] text-[#8a6745]",
  },
];

function projectHref(repo: LibraryRepo) {
  return `/code/${encodeURIComponent(repo.id)}`;
}

function shortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  href,
  loading,
  surface,
}: {
  label: string;
  value: number;
  description: string;
  icon: LucideIcon;
  href: string;
  loading: boolean;
  surface: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-h-[155px] flex-col rounded-[22px] border border-white/60 ${surface} p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_#25272112] sm:p-[18px]`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-[#1d1d1a] text-white shadow-sm">
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <ArrowDownRight size={16} className="mt-1 text-[#a4a69b] transition group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#59654b]" />
      </div>
      <p className="mt-auto pt-4 text-[30px] font-medium leading-none tracking-[-1.2px] text-[#252521]">
        {loading ? <span className="inline-block h-7 w-10 animate-pulse rounded-md bg-[#eeeee7] align-middle" /> : value}
      </p>
      <p className="mt-2 text-[12px] font-semibold text-[#373a32]">{label}</p>
      <p className="mt-1 text-[10px] leading-[1.5] text-[#56564f]">{description}</p>
    </Link>
  );
}

function ProjectRow({ repo }: { repo: LibraryRepo }) {
  const hasContent = Boolean(repo.hasCode || repo.subFiles.some((file) => file.hasCode));

  return (
    <Link
      href={projectHref(repo)}
      className="group flex min-h-[190px] min-w-0 flex-col rounded-[20px] border border-[#eee9dd] bg-[#fffdf7] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#ded2bb] hover:shadow-[0_14px_30px_#574a2b12]"
    >
      <span className="flex items-center justify-between gap-3">
        <span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${hasContent ? "bg-[#d8e8dc] text-[#315c4d]" : "bg-[#f1e4d1] text-[#846545]"}`}>{hasContent ? "Code ready" : "Getting started"}</span>
        <FolderGit2 size={17} strokeWidth={1.8} className="text-[#666b5e]" />
      </span>
      <span className="mt-5 min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold tracking-[-.2px] text-[#30332c]">{repo.name}</span>
        <span className="mt-1.5 block truncate font-mono text-[9px] text-[#96988f]">{repo.codeId}</span>
      </span>
      <span className="mt-4 flex items-center justify-between border-t border-[#eee9dd] pt-3 text-[9px] text-[#82857a]">
        <span>{hasContent ? "Ready to browse" : "No code added yet"}</span>
        <span>{shortDate(repo.updatedAt)}</span>
      </span>
    </Link>
  );
}

export function DashboardHome() {
  const user = useAppSelector(selectAuthUser);
  const { repos, loading: libraryLoading } = useLibrary();
  const { notifications, isPending: notificationsLoading } = useNotifications();
  const { incoming, isPending: requestsLoading } = useConnectionRequests();

  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const pendingCount = incoming.filter((request) => request.status === "pending").length;
  const codeRepoCount = (repos ?? []).filter(
    (repo) => repo.hasCode || repo.subFiles.some((subFile) => subFile.hasCode),
  ).length;
  const recentRepos = [...(repos ?? [])]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 4);
  const recentNotifications = [...notifications]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 4);
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  return (
    <div className="mx-auto w-full max-w-[1480px] space-y-5 pb-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5 pb-1">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-semibold leading-[1.08] tracking-[-1.8px] text-[#22231f]">
            Good morning, {firstName}.
          </h1>
          <p className="mt-2 text-[13px] text-[#777873]">Your code, projects, and collaboration activity in one place.</p>
        </div>
        <Link
          href="/dashboard/library"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#24251f] px-5 text-[11px] font-semibold text-white shadow-[0_4px_12px_#2527211c] transition hover:bg-[#3a3d34]"
        >
          <Plus size={15} /> New project
        </Link>
      </div>

      <section aria-label="Workspace overview" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Library projects" value={repos?.length ?? 0} description="Projects in your workspace" icon={FolderGit2} href="/dashboard/library" loading={libraryLoading} surface="bg-[#d8e8dc]" />
        <StatCard label="Projects with code" value={codeRepoCount} description="Ready to browse and share" icon={Code2} href="/dashboard/library" loading={libraryLoading} surface="bg-[#d1e3e6]" />
        <StatCard label="Pending requests" value={pendingCount} description="People waiting for a response" icon={Inbox} href="/dashboard/seeking-control" loading={requestsLoading} surface="bg-[#f0ddc6]" />
        <StatCard label="Unread activity" value={unreadCount} description="Updates that need your attention" icon={Bell} href="/dashboard/notifications" loading={notificationsLoading} surface="bg-[#efe6c1]" />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.85fr)]">
        <section className="overflow-hidden rounded-[22px] border border-[#e9e2d3] bg-[#fffdf7]">
          <div className="flex items-center justify-between gap-3 border-b border-[#f2efe6] px-4 py-4 sm:px-5">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[1px] text-[#96988e]">Keep building</p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-[-.35px] text-[#30332c]">Recent projects</h2>
            </div>
            <Link href="/dashboard/library" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5d684e] hover:text-[#252721]">
              View library <ArrowRight size={13} />
            </Link>
          </div>
          <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3">
            {libraryLoading ? (
              <div className="col-span-full grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading projects">
                {[0, 1, 2].map((item) => <div key={item} className="h-[190px] animate-pulse rounded-[20px] bg-[#f2eadb]" />)}
              </div>
            ) : recentRepos.length > 0 ? (
              recentRepos.map((repo) => <ProjectRow key={repo.id} repo={repo} />)
            ) : (
              <div className="col-span-full px-4 py-8 text-center">
                <span className="mx-auto grid size-11 place-items-center rounded-[14px] bg-[#f0f1e9] text-[#68745b]"><BookOpen size={19} /></span>
                <h3 className="mt-3 text-[12px] font-semibold text-[#383b34]">Your next project starts here</h3>
                <p className="mx-auto mt-1.5 max-w-[280px] text-[10px] leading-[1.6] text-[#85877e]">Create a library project to keep your code organized and ready to share.</p>
                <Link href="/dashboard/library" className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#252721] px-3 text-[10px] font-semibold text-white hover:bg-[#3a3d34]"><Plus size={13} /> Create a project</Link>
              </div>
            )}
          </div>
          {repos && repos.length > 0 && (
            <Link href="/dashboard/library" className="flex items-center justify-center gap-1.5 border-t border-[#efefe9] px-4 py-3 text-[9px] font-medium text-[#85877e] transition hover:bg-[#fafaf6] hover:text-[#454a3c]">
              {repos.length > 4 ? `And ${repos.length - 4} more in your library` : "All projects in your library"} <ChevronRight size={13} />
            </Link>
          )}
        </section>

        <section className="rounded-[22px] border border-[#e9e2d3] bg-[#fffdf7] p-4 sm:p-5">
          <div className="mb-3">
            <p className="text-[9px] font-semibold uppercase tracking-[1px] text-[#96988e]">Move with intention</p>
            <h2 className="mt-1 text-[15px] font-semibold tracking-[-.35px] text-[#30332c]">Quick launch</h2>
          </div>
          <div className="grid gap-1">
            {shortcuts.map(({ label, description, href, icon: Icon, tone }) => (
              <Link key={href} href={href} className="group flex items-center gap-3 rounded-[12px] px-2.5 py-3 transition hover:bg-[#f5f5ef]">
                <span className={`grid size-9 shrink-0 place-items-center rounded-[11px] ${tone}`}><Icon size={16} strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold text-[#373a33]">{label}</span>
                  <span className="mt-0.5 block text-[9px] text-[#888a81]">{description}</span>
                </span>
                <ArrowRight size={14} className="text-[#b4b6ac] transition group-hover:translate-x-0.5 group-hover:text-[#586747]" />
              </Link>
            ))}
          </div>
          <Link href="/dashboard/library" className="mt-3 flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#e7e7de] bg-[#fafaf6] text-[10px] font-semibold text-[#484c42] transition hover:border-[#cdd2c3] hover:bg-[#f4f5ed]">
            <Plus size={14} /> Create or organize a project
          </Link>
        </section>
      </div>

      <section className="overflow-hidden rounded-[22px] border border-[#e9e2d3] bg-[#fffdf7]">
        <div className="flex items-center justify-between gap-3 border-b border-[#f2efe6] px-4 py-4 sm:px-5">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[1px] text-[#96988e]">Stay in the loop</p>
            <h2 className="mt-1 text-[15px] font-semibold tracking-[-.35px] text-[#30332c]">Recent activity</h2>
          </div>
          <Link href="/dashboard/notifications" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5d684e] hover:text-[#252721]">All activity <ArrowRight size={13} /></Link>
        </div>
        {notificationsLoading ? (
          <div className="space-y-2 p-4 sm:p-5" aria-label="Loading activity">
            {[0, 1].map((item) => <div key={item} className="h-12 animate-pulse rounded-xl bg-[#f2f2ec]" />)}
          </div>
        ) : recentNotifications.length > 0 ? (
          <ul className="divide-y divide-[#f0f0ea] px-4 sm:px-5">
            {recentNotifications.map((notification) => (
              <li key={notification.id} className="flex items-center gap-3 py-3">
                <span className={`grid size-8 shrink-0 place-items-center rounded-[10px] ${notification.read ? "bg-[#f1f1eb] text-[#85877e]" : "bg-[#e9eddf] text-[#586747]"}`}>
                  {notification.source === "User" ? <UsersRound size={14} /> : <CircleDot size={14} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[10px] font-semibold text-[#383b34]">
                    <span className="truncate">{notification.title}</span>
                    {!notification.read && <i className="size-1.5 shrink-0 rounded-full bg-[#82936e]" />}
                  </span>
                  <span className="mt-0.5 block truncate text-[9px] text-[#85877e]">{notification.message}</span>
                </span>
                <time className="shrink-0 text-[9px] text-[#a0a196]">{shortDate(notification.createdAt)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="grid size-9 place-items-center rounded-[11px] bg-[#f1f1eb] text-[#85877e]"><Check size={16} /></span>
            <span><span className="block text-[11px] font-semibold text-[#45483f]">You’re all caught up</span><span className="mt-0.5 block text-[9px] text-[#888a81]">New project and connection updates will show here.</span></span>
          </div>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1 text-[9px] text-[#999b91]">
        <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#91a17a]" /> A focused space for the work you care about.</span>
        <Link href="/dashboard/library" className="inline-flex items-center gap-1 hover:text-[#565d4c]">Browse projects <Search size={11} /></Link>
      </footer>
    </div>
  );
}
