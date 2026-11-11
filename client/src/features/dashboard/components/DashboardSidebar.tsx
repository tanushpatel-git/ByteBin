"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Activity, Bell, BellOff, BellRing, BookOpen, Bot, Compass, Code2, GitBranch, GitCommitHorizontal, Home, LoaderCircle, LogOut, Plus, Settings } from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { useSignOut } from "@/features/auth/hooks";
import { avatarSrc } from "../lib/avatar";

const groups = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", icon: Home, href: "/dashboard" },
      { label: "Library", icon: BookOpen, href: "/dashboard/library" },
      { label: "Git Control", icon: GitBranch, href: "/dashboard/git" },
      { label: "Commit finder", icon: GitCommitHorizontal, href: "/dashboard/commits" },
      { label: "AI Assistant", icon: Bot, href: "/dashboard/assistant" },
    ],
  },
  {
    label: "Collaboration",
    items: [
      { label: "Connections", icon: Compass, href: "/dashboard/seeking-control" },
      { label: "Activity", icon: Activity, href: "/dashboard/notifications" },
    ],
  },
];

type DashboardSidebarProps = {
  name: string;
  email?: string;
  avatarData: string;
  notificationsEnabled: boolean;
  hasUnread: boolean;
  onNotificationsClick: () => void;
};

export function DashboardSidebar({ name, email, avatarData, notificationsEnabled, hasUnread, onNotificationsClick }: DashboardSidebarProps) {
  const pathname = usePathname();
  const isGitWorkspace = pathname.startsWith("/dashboard/git/") && pathname !== "/dashboard/git/idea";
  const { pending: signingOut, signOut } = useSignOut();

  return (
    <aside className={`sticky top-0 z-20 flex h-screen w-[236px] flex-col border-r border-[#e8e3d8] bg-[#fffdf7] px-4 py-5 max-[850px]:fixed max-[850px]:inset-x-0 max-[850px]:bottom-0 max-[850px]:top-auto max-[850px]:h-[76px] max-[850px]:w-full max-[850px]:flex-row max-[850px]:items-center max-[850px]:gap-2 max-[850px]:overflow-x-auto max-[850px]:border-r-0 max-[850px]:border-t max-[850px]:px-2 max-[850px]:py-2 max-[850px]:shadow-[0_-8px_24px_#34291812] ${isGitWorkspace ? "!h-dvh max-[850px]:!h-[76px]" : ""}`}>
      <Link href="/dashboard" className="mb-8 flex shrink-0 items-center gap-3 px-2 text-[18px] font-bold tracking-[-.65px] text-[#292722] no-underline max-[850px]:mb-0 max-[850px]:mr-2 max-[850px]:px-1">
        <span className="grid size-9 place-items-center rounded-[13px] bg-[#376e5e] text-white shadow-[0_4px_12px_#376e5e44]"><Code2 size={19} /></span>
        <span className="max-[850px]:hidden">ByteBin</span>
      </Link>

      <nav aria-label="Dashboard navigation" className="grid gap-6 max-[850px]:flex max-[850px]:min-w-0 max-[850px]:flex-1 max-[850px]:gap-2 max-[850px]:overflow-x-auto">
        {groups.map((group) => (
          <section key={group.label} className="grid gap-1 max-[850px]:flex max-[850px]:shrink-0 max-[850px]:gap-1">
            <h2 className="mb-1 px-3 text-[9px] font-semibold uppercase tracking-[1.15px] text-[#a39a8b] max-[850px]:hidden">{group.label}</h2>
            {group.items.map(({ label, icon: Icon, href }) => {
              const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link key={href} href={href} aria-label={label} title={label} aria-current={active ? "page" : undefined}
                  className={`flex h-10 shrink-0 items-center gap-3 rounded-[12px] px-3 text-[11px] font-medium no-underline transition max-[850px]:size-11 max-[850px]:justify-center max-[850px]:px-0 ${active ? "bg-[#e2ede4] text-[#315c4d]" : "text-[#777168] hover:bg-[#f2efe6] hover:text-[#29251f]"}`}>
                  <Icon size={17} strokeWidth={active ? 2 : 1.75} />
                  <span className="whitespace-nowrap max-[850px]:hidden">{label}</span>
                  {active && <span className="ml-auto size-1.5 rounded-full bg-[#729a7f] max-[850px]:hidden" />}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>

      <div className="mt-auto grid gap-2 border-t border-[#f2efe6] pt-4 max-[850px]:mt-0 max-[850px]:flex max-[850px]:shrink-0 max-[850px]:gap-1 max-[850px]:border-l max-[850px]:border-t-0 max-[850px]:pl-2 max-[850px]:pt-0">
        <button type="button" onClick={onNotificationsClick} aria-label="Open notifications" title="Open notifications" className="flex h-10 items-center gap-3 rounded-[12px] px-3 text-left text-[11px] font-medium text-[#777168] transition hover:bg-[#f2efe6] hover:text-[#29251f] max-[850px]:size-11 max-[850px]:justify-center max-[850px]:px-0">
          {notificationsEnabled ? (hasUnread ? <BellRing size={17} /> : <Bell size={17} />) : <BellOff size={17} />}
          <span className="max-[850px]:hidden">Notifications</span>
          {hasUnread && <span className="ml-auto size-1.5 rounded-full bg-[#376e5e] max-[850px]:hidden" />}
        </button>
        <Link href="/dashboard/settings" aria-current={pathname === "/dashboard/settings" ? "page" : undefined} className={`flex h-10 items-center gap-3 rounded-[12px] px-3 text-[11px] font-medium no-underline transition max-[850px]:size-11 max-[850px]:justify-center max-[850px]:px-0 ${pathname === "/dashboard/settings" ? "bg-[#f2efe6] text-[#292722]" : "text-[#777168] hover:bg-[#f2efe6] hover:text-[#29251f]"}`}>
          <Settings size={17} /><span className="max-[850px]:hidden">Settings</span>
        </Link>
        <Link href="/docs" aria-label="ByteBin documentation" title="ByteBin documentation" className="flex h-10 items-center gap-3 rounded-[12px] px-3 text-[11px] font-medium text-[#777168] no-underline transition hover:bg-[#f2efe6] hover:text-[#29251f] max-[850px]:size-11 max-[850px]:justify-center max-[850px]:px-0">
          <BookOpen size={17} /><span className="max-[850px]:hidden">Documentation</span>
        </Link>
        <div className="mt-2 flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-[16px] border border-[#eee3d5] bg-[#f2efe6] p-2.5 max-[850px]:mt-0 max-[850px]:gap-2 max-[850px]:border-0 max-[850px]:bg-transparent max-[850px]:p-0">
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#292722] text-[11px] font-semibold text-white">{avatarData ? <Image src={avatarSrc(avatarData, 64)} alt="" width={36} height={36} unoptimized className="size-full object-cover" /> : name.charAt(0).toUpperCase()}</span>
          <span className="min-w-0 flex-[1_1_0%] overflow-hidden max-[850px]:hidden"><span className="block max-w-full truncate text-[10px] font-semibold text-[#292722]">{name}</span>{email && <span title={email} className="mt-0.5 block max-w-full truncate overflow-hidden text-ellipsis whitespace-nowrap text-[9px] text-[#898174]">{email}</span>}</span>
          <button type="button" onClick={() => void signOut()} disabled={signingOut} aria-label="Log out" title="Log out" className="flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-[#e8dece] bg-[#fffdf7] px-2 text-[9px] font-semibold text-[#6d6258] transition hover:border-[#d7b8a1] hover:bg-white hover:text-[#3d3029] disabled:opacity-50 max-[850px]:size-10 max-[850px]:justify-center max-[850px]:border-0 max-[850px]:bg-transparent max-[850px]:px-0">{signingOut ? <LoaderCircle size={15} className="animate-spin" /> : <LogOut size={15} />}<span className="max-[850px]:hidden">Log out</span></button>
        </div>
      </div>
      <Link href="/dashboard/library" aria-label="New project" title="New project" className="absolute right-4 top-5 hidden size-10 place-items-center rounded-[13px] bg-[#376e5e] text-[#33241f] transition hover:bg-[#447e6d] xl:grid max-[850px]:hidden"><Plus size={18} /></Link>
    </aside>
  );
}
