"use client";

import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Bot,
  Compass,
  GitBranch,
  GitCommitHorizontal,
  Home,
  Plus,
  Settings,
} from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";

const navigationGroups = [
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
      { label: "Seeking Control", icon: Compass, href: "/dashboard/seeking-control" },
      { label: "Notifications", icon: Bell, href: "/dashboard/notifications" },
    ],
  },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  const isGitWorkspace = pathname.startsWith("/dashboard/git/") && pathname !== "/dashboard/git/idea";

  return (
    <aside
      className={`sticky top-[62px] flex h-[calc(100vh-62px)] min-h-[620px] flex-col self-start border-r border-[#e7e7de] bg-[#f8f8f3] px-3.5 py-5 max-[1180px]:px-2.5 max-[850px]:hidden ${isGitWorkspace ? "!h-[calc(100dvh-62px)] !min-h-0" : ""}`}
    >
      <div className="mb-5 px-3">
        <p className="text-[9px] font-semibold uppercase tracking-[1.2px] text-[#a0a196]">Your space</p>
        <p className="mt-1 text-[11px] text-[#777a70]">Build, organize, share.</p>
      </div>

      <nav aria-label="Dashboard navigation" className="grid gap-5">
        {navigationGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[9px] font-semibold uppercase tracking-[.95px] text-[#a0a196]">{group.label}</p>
            <div className="grid gap-1">
              {group.items.map(({ label, icon: Icon, href }) => {
                const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex h-[39px] items-center gap-3 rounded-[10px] px-3 text-[11px] font-medium no-underline transition ${
                      active
                        ? "bg-[#e9eddf] text-[#39442f]"
                        : "text-[#63665d] hover:bg-[#efefe8] hover:text-[#292c26]"
                    }`}
                  >
                    {active && <span className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[#87956f]" />}
                    <Icon size={16} strokeWidth={active ? 2 : 1.75} className={active ? "text-[#657650]" : "text-[#888b80] group-hover:text-[#606653]"} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-auto space-y-3 pt-6">
        <Link href="/dashboard/library" className="group block rounded-[14px] border border-[#e4e6dc] bg-white/70 p-3.5 no-underline transition hover:border-[#cbd2bd] hover:bg-white">
          <span className="grid size-8 place-items-center rounded-[10px] bg-[#e9eddf] text-[#5f704a]"><Plus size={15} /></span>
          <span className="mt-3 block text-[10px] font-semibold text-[#383b34]">Start a project</span>
          <span className="mt-1 block text-[9px] leading-[1.55] text-[#898b82]">Create a space for code you want to keep close.</span>
          <span className="mt-3 inline-flex items-center gap-1 text-[9px] font-semibold text-[#65714f]">Open your library <BookOpen size={11} className="transition group-hover:translate-x-0.5" /></span>
        </Link>

        <Link
          href="/dashboard/settings"
          aria-current={pathname === "/dashboard/settings" ? "page" : undefined}
          className={`flex h-[39px] items-center gap-3 rounded-[10px] px-3 text-[11px] font-medium no-underline transition ${pathname === "/dashboard/settings" ? "bg-[#e9eddf] text-[#39442f]" : "text-[#777a70] hover:bg-[#efefe8] hover:text-[#292c26]"}`}
        >
          <Settings size={16} strokeWidth={1.75} />
          Settings
        </Link>
      </div>
    </aside>
  );
}
