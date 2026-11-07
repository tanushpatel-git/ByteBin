"use client";

import { usePathname } from "next/navigation";
import { BarChart3, Bell, Compass, FileText, GitBranch, GitCommitHorizontal, Home, PlusCircle, Settings } from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
const styles = {
  sidebar: "sticky top-[62px] flex h-[calc(100vh-62px)] min-h-[650px] flex-col self-start border-r border-[#deded1] px-[17px] py-5 max-[1180px]:px-3 max-[850px]:hidden",
  sideLinks: "grid gap-[5px] border-b border-[#e4e3d8] pb-[18px] [&_a]:flex [&_a]:h-10 [&_a]:w-full [&_a]:cursor-pointer [&_a]:items-center [&_a]:gap-[14px] [&_a]:rounded-lg [&_a]:px-[13px] [&_a]:text-left [&_a]:text-[#353831] [&_a]:no-underline [&_a:hover]:bg-[#efeee2] [&_a:hover]:text-[#191b17] [&_button]:flex [&_button]:h-10 [&_button]:w-full [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-[14px] [&_button]:rounded-lg [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-[13px] [&_button]:text-left [&_button]:text-[#353831] [&_button:hover]:bg-[#efeee2] [&_button:hover]:text-[#191b17]",
  selectedSide: "!bg-[#efeee2] !text-[#191b17]",
  recent: "pt-[22px] [&>p]:mb-[13px] [&>p]:ml-[13px] [&>p]:text-[9px] [&>p]:font-semibold [&>p]:tracking-[.4px] [&>p]:text-[#55584f] [&>button]:mb-[13px] [&>button]:grid [&>button]:w-full [&>button]:grid-cols-[22px_1fr_6px] [&>button]:items-start [&>button]:gap-[7px] [&>button]:border-0 [&>button]:bg-transparent [&>button]:px-[7px] [&>button]:py-[5px] [&>button]:text-left [&>button]:cursor-pointer [&_b]:block [&_b]:text-[10px] [&_b]:font-medium [&_b]:leading-[1.5] [&_b]:text-[#3b3d37] [&_small]:mt-1 [&_small]:block [&_small]:text-[9px] [&_small]:text-[#888a81] [&>button>i]:mt-[7px] [&>button>i]:size-1.5 [&>button>i]:rounded-full [&>button>i]:bg-[#93a97e]",
  recentIcon: "grid size-[19px] place-items-center rounded-[5px] border border-[#deded2] text-[#55584f]",
  sidebarNote: "mt-auto px-[15px] pt-[10px] text-[#21231d] [&>span]:inline-block [&>span]:-rotate-2 [&>span]:rounded-[14px_14px_14px_4px] [&>span]:border [&>span]:border-[#30322b] [&>span]:px-[14px] [&>span]:py-[11px] [&>span]:text-xs [&>span]:leading-[1.5] [&>div]:mx-auto [&>div]:mt-5 [&>div]:grid [&>div]:size-[85px] [&>div]:place-items-center [&>div]:rounded-[55%_45%_40%_60%] [&>div]:bg-[radial-gradient(ellipse_at_50%_64%,#262923_0_48%,transparent_50%)] [&>div]:text-[55px] [&>div]:text-[#ecebdd]",
};

const navigation = [
  { label: "Dashboard", icon: Home, href: "/dashboard" },
  { label: "Git Control", icon: GitBranch, href: "/dashboard/git" },
  { label: "Git Commit Finding", icon: GitCommitHorizontal, href: "/dashboard/commits" },
  { label: "Seeking Control", icon: Compass, href: "/dashboard/seeking-control" },
  { label: "Library", icon: PlusCircle, href: "/dashboard/library" },
  { label: "Notifications", icon: Bell, href: "/dashboard/notifications" },
  { label: "Settings", icon: Settings, href: "/dashboard/settings" },
];
const recent = [{ title: "Customer Churn Prediction", meta: "Apr 28, 2025  ·  12 models" }, { title: "House Price Regression", meta: "Apr 26, 2025  ·  8 models" }, { title: "Titanic Classification", meta: "Apr 24, 2025  ·  6 models" }, { title: "Employee Attrition", meta: "Apr 22, 2025  ·  10 models" }];

export function DashboardSidebar() {
  const pathname = usePathname();
  const isGitWorkspace = pathname.startsWith("/dashboard/git/") && pathname !== "/dashboard/git/idea";

  return <aside className={`${styles.sidebar}${isGitWorkspace ? "!h-[calc(100dvh-62px)] !min-h-0" : ""}`}><div className={styles.sideLinks}>{navigation.map(({ label, icon: Icon, href }) => href ? <Link key={label} href={href} className={pathname === href ? styles.selectedSide : ""}><Icon size={18} strokeWidth={1.7} /><span>{label}</span></Link> : <button key={label} type="button" disabled><Icon size={18} strokeWidth={1.7} /><span>{label}</span></button>)}</div><div className={styles.recent}><p>RECENT ANALYSES</p>{recent.map((item, i) => <button key={item.title} type="button"><span className={styles.recentIcon}>{i === 0 ? <BarChart3 size={15} /> : <FileText size={15} />}</span><span><b>{item.title}</b><small>{item.meta}</small></span>{i === 0 && <i />}</button>)}</div><div className={styles.sidebarNote}><span>“Make Your Life Well<br />By Doing what your life”</span><div aria-hidden="true">✦</div></div></aside>;
}
