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
  Sparkles,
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
  accent,
}: {
  label: string;
  value: number;
  description: string;
  icon: LucideIcon;
  href: string;
  loading: boolean;
  accent: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-[18px] border border-[#e7e7de] bg-white/75 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#c8ceb9] hover:bg-white hover:shadow-[0_10px_28px_#2527210c] sm:p-[18px]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`grid size-10 place-items-center rounded-[13px] ${accent}`}>
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <ArrowDownRight size={16} className="mt-1 text-[#a4a69b] transition group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#59654b]" />
      </div>
      <p className="mt-4 text-[26px] font-semibold leading-none tracking-[-1.2px] text-[#252721]">
        {loading ? <span className="inline-block h-7 w-10 animate-pulse rounded-md bg-[#eeeee7] align-middle" /> : value}
      </p>
      <p className="mt-2 text-[12px] font-semibold text-[#373a32]">{label}</p>
      <p className="mt-1 text-[10px] leading-[1.5] text-[#85877d]">{description}</p>
    </Link>
  );
}

function ProjectRow({ repo }: { repo: LibraryRepo }) {
  const hasContent = Boolean(repo.hasCode || repo.subFiles.some((file) => file.hasCode));

  return (
    <Link
      href={projectHref(repo)}
      className="group flex min-w-0 items-center gap-3 rounded-[13px] px-3 py-3 transition hover:bg-[#f5f5ef]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-[#e8e8df] bg-white text-[#666b5e]">
        <FolderGit2 size={17} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold text-[#30332c]">{repo.name}</span>
        <span className="mt-1 block truncate font-mono text-[9px] text-[#96988f]">{repo.codeId}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 sm:inline-flex">
        <i className={`size-1.5 rounded-full ${hasContent ? "bg-[#82936e]" : "bg-[#c4c5bb]"}`} />
        <span className="text-[9px] text-[#82857a]">{hasContent ? "Has code" : "Empty"}</span>
      </span>
      <span className="hidden w-[54px] shrink-0 text-right text-[9px] text-[#a0a196] md:block">{shortDate(repo.updatedAt)}</span>
      <ChevronRight size={15} className="shrink-0 text-[#b5b7ad] transition group-hover:translate-x-0.5 group-hover:text-[#606653]" />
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
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div>
          <p className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[1.25px] text-[#818579]">
            <span className="size-1.5 rounded-full bg-[#8d9b76]" /> Your workspace
          </p>
          <h1 className="text-[clamp(25px,3vw,34px)] font-semibold leading-[1.08] tracking-[-1.6px] text-[#252721]">
            Good to see you, {firstName}.
          </h1>
          <p className="mt-2 text-[12px] text-[#777a70]">Pick up where you left off, or start something new.</p>
        </div>
        <Link
          href="/dashboard/library"
          className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#252721] px-4 text-[11px] font-semibold text-white shadow-[0_4px_12px_#2527211c] transition hover:bg-[#3a3d34]"
        >
          <Plus size={15} /> New project
        </Link>
      </div>

      <section className="relative isolate overflow-hidden rounded-[22px] bg-[#252a24] px-5 py-6 text-white shadow-[0_16px_45px_#25272118] sm:px-8 sm:py-8 lg:min-h-[220px] lg:px-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_42%,rgba(188,211,151,.2),transparent_34%),linear-gradient(115deg,#252a24_10%,#30382e_100%)]" />
        <div className="pointer-events-none absolute -right-8 -top-24 -z-10 size-[300px] rounded-full border border-white/[0.07] sm:right-8 sm:size-[390px]" />
        <div className="pointer-events-none absolute right-7 top-[-74px] -z-10 size-[245px] rounded-full border border-white/[0.07] sm:right-[92px] sm:size-[280px]" />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="max-w-[660px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0edc3]/20 bg-[#e0edc3]/[0.08] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[1px] text-[#d8e7bd]">
              <Sparkles size={12} /> One home for your code
            </span>
            <h2 className="mt-4 max-w-[540px] text-[clamp(24px,3.3vw,39px)] font-medium leading-[1.08] tracking-[-1.7px] text-[#fbfcf6]">
              Build with context.<br className="hidden sm:block" /> Keep your work connected.
            </h2>
            <p className="mt-3 max-w-[480px] text-[11px] leading-[1.7] text-[#d4d8ce]/75 sm:text-[12px]">
              Bring repositories, AI code help, and people you collaborate with into one calm workspace.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/dashboard/git" className="inline-flex h-10 items-center gap-2 rounded-[9px] bg-[#d9edb9] px-3.5 text-[10px] font-semibold text-[#262d22] transition hover:bg-[#e5f6cc]">
                Open Git Control <ArrowRight size={14} />
              </Link>
              <Link href="/dashboard/library" className="inline-flex h-10 items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.04] px-3.5 text-[10px] font-medium text-white transition hover:bg-white/[0.1]">
                Explore your library
              </Link>
              <Link href="/dashboard/assistant" className="inline-flex h-10 items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.04] px-3.5 text-[10px] font-medium text-white transition hover:bg-white/[0.1]">
                Open AI Assistant
              </Link>
            </div>
          </div>

          <div className="hidden min-h-[155px] items-center justify-center lg:flex" aria-hidden="true">
            <div className="relative grid size-[170px] place-items-center">
              <div className="absolute inset-2 rounded-full border border-white/[0.1]" />
              <div className="absolute inset-[25px] rounded-full border border-dashed border-white/[0.14]" />
              <div className="absolute left-[13px] top-[28px] grid size-9 place-items-center rounded-[11px] border border-white/10 bg-[#394236] text-[#d9edb9] shadow-xl">
                <GitBranch size={16} />
              </div>
              <div className="absolute bottom-[23px] right-[13px] grid size-9 place-items-center rounded-[11px] border border-white/10 bg-[#394236] text-[#d9edb9] shadow-xl">
                <Code2 size={16} />
              </div>
              <div className="absolute right-[13px] top-[21px] grid size-8 place-items-center rounded-full border border-white/10 bg-[#394236] text-[#e8d6b6] shadow-xl">
                <UsersRound size={14} />
              </div>
              <div className="grid size-[68px] place-items-center rounded-[20px] border border-[#e2efc8]/20 bg-[#d9edb9] text-[#2b3325] shadow-[0_12px_35px_#10130f55]">
                <Code2 size={29} strokeWidth={1.7} />
              </div>
              <span className="absolute bottom-[-3px] rounded-full border border-white/10 bg-[#30372e] px-2.5 py-1 text-[8px] font-medium tracking-[.7px] text-[#d5dacd]">YOUR WORKSPACE</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Workspace overview" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Library projects" value={repos?.length ?? 0} description="Projects in your workspace" icon={FolderGit2} href="/dashboard/library" loading={libraryLoading} accent="bg-[#e9eddf] text-[#586747]" />
        <StatCard label="Projects with code" value={codeRepoCount} description="Ready to browse and share" icon={Code2} href="/dashboard/library" loading={libraryLoading} accent="bg-[#e8ebf3] text-[#5b6684]" />
        <StatCard label="Pending requests" value={pendingCount} description="People waiting for a response" icon={Inbox} href="/dashboard/seeking-control" loading={requestsLoading} accent="bg-[#f2eadf] text-[#8c6a45]" />
        <StatCard label="Unread activity" value={unreadCount} description="Updates that need your attention" icon={Bell} href="/dashboard/notifications" loading={notificationsLoading} accent="bg-[#f2e8e9] text-[#8b5b61]" />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.85fr)]">
        <section className="overflow-hidden rounded-[18px] border border-[#e7e7de] bg-white/75">
          <div className="flex items-center justify-between gap-3 border-b border-[#efefe9] px-4 py-4 sm:px-5">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[1px] text-[#96988e]">Keep building</p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-[-.35px] text-[#30332c]">Recent projects</h2>
            </div>
            <Link href="/dashboard/library" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5d684e] hover:text-[#252721]">
              View library <ArrowRight size={13} />
            </Link>
          </div>
          <div className="p-2 sm:p-2.5">
            {libraryLoading ? (
              <div className="space-y-1 p-2" aria-label="Loading projects">
                {[0, 1, 2].map((item) => <div key={item} className="h-[58px] animate-pulse rounded-xl bg-[#f2f2ec]" />)}
              </div>
            ) : recentRepos.length > 0 ? (
              recentRepos.map((repo) => <ProjectRow key={repo.id} repo={repo} />)
            ) : (
              <div className="px-4 py-8 text-center">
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

        <section className="rounded-[18px] border border-[#e7e7de] bg-white/75 p-4 sm:p-5">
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

      <section className="overflow-hidden rounded-[18px] border border-[#e7e7de] bg-white/75">
        <div className="flex items-center justify-between gap-3 border-b border-[#efefe9] px-4 py-4 sm:px-5">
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
