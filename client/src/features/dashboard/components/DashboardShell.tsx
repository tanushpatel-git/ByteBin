"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { BookOpen, Compass, GitBranch, Home } from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { DashboardHeader } from "./DashboardHeader";
import { useNotifications } from "../hooks/useNotifications";
import { DashboardSidebar } from "./DashboardSidebar";
import { NotificationModal } from "./NotificationModal";
import { SessionTransition } from "./SessionTransition";

const styles = {
  app: "min-h-screen bg-[#fbfaf3] text-[12px] text-[#171916] [--line:#deded1]",
  frame: "grid min-h-[calc(100vh-62px)] grid-cols-[226px_minmax(0,1fr)] max-[1180px]:grid-cols-[190px_minmax(0,1fr)] max-[850px]:grid-cols-1 max-[560px]:min-h-[calc(100vh-56px)]",
  main: "mx-auto my-0 w-full min-w-0 max-w-[1760px] px-[25px] py-[19px] pb-6 max-[1180px]:px-[18px] max-[850px]:px-4 max-[850px]:pb-7 max-[560px]:px-3.5",
  toast: "fixed bottom-[22px] right-6 z-20 flex max-w-[calc(100vw-40px)] cursor-pointer items-center gap-[18px] rounded-[9px] border border-[#deded1] bg-[#252721] px-4 py-3 text-xs text-white shadow-[0_8px_30px_#0002] [&>span]:text-base",
};

const mobileNavigation = [
  { label: "Overview", href: "/dashboard", icon: Home },
  { label: "Library", href: "/dashboard/library", icon: BookOpen },
  { label: "Git Control", href: "/dashboard/git", icon: GitBranch },
  { label: "Connections", href: "/dashboard/seeking-control", icon: Compass },
];

type DashboardPrefs = {
  notificationsEnabled: boolean;
  updateNotifications: (enabled: boolean) => void;
};

const PrefsContext = createContext<DashboardPrefs | null>(null);

export function useDashboardPrefs(): DashboardPrefs {
  const prefs = useContext(PrefsContext);
  if (!prefs) throw new Error("useDashboardPrefs must be used inside DashboardShell");
  return prefs;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isGitWorkspace = pathname.startsWith("/dashboard/git/") && pathname !== "/dashboard/git/idea";
  const user = useAppSelector(selectAuthUser);
  const authReady = useAppSelector(selectAuthReady);
  const router = useRouter();
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => typeof window === "undefined" ? true : window.localStorage.getItem("bytebin:notifications-enabled") !== "false");
  const [notice, setNotice] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const { notifications } = useNotifications();
  const hasUnread = notifications.some((item) => !item.read);

  useEffect(() => {
    if (authReady && !user) router.replace("/login?redirect=%2Fdashboard");
  }, [authReady, router, user]);

  function updateNotifications(enabled: boolean) {
    setNotificationsEnabled(enabled);
    window.localStorage.setItem("bytebin:notifications-enabled", String(enabled));
  }

  if (!authReady || !user) {
    return <SessionTransition state={authReady ? "redirecting" : "connecting"} />;
  }

  return (
    <PrefsContext.Provider value={{ notificationsEnabled, updateNotifications }}>
      <div className={`${styles.app}${isGitWorkspace ? " h-dvh overflow-hidden" : ""}`}>
        <DashboardHeader
          name={user?.name || "Amaan"}
          email={user?.email}
          avatarData={user.avatarUrl}
           notificationsEnabled={notificationsEnabled}
           hasUnread={hasUnread}
           onNotificationsClick={() => setNotificationOpen(true)}
          onSettingsClick={() => router.push("/dashboard/settings")}
        />
        {!isGitWorkspace && (
          <nav aria-label="Dashboard shortcuts" className="sticky top-[62px] z-[9] flex gap-1 overflow-x-auto border-b border-[#e7e7de] bg-[#f8f8f3]/95 px-2.5 py-2 backdrop-blur max-[560px]:top-14 max-[850px]:flex min-[851px]:hidden">
            {mobileNavigation.map(({ label, href, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-9 shrink-0 items-center gap-2 rounded-[9px] px-3 text-[10px] font-medium no-underline transition ${active ? "bg-[#e9eddf] text-[#39442f]" : "text-[#686b61] hover:bg-[#efefe8]"}`}
                >
                  <Icon size={14} strokeWidth={active ? 2 : 1.75} />
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className={`${styles.frame}${isGitWorkspace ? " !h-[calc(100dvh-62px)] !min-h-0 overflow-hidden" : ""}`}>
          <DashboardSidebar />
          <main className={`${styles.main}${isGitWorkspace ? " min-h-0 overflow-hidden" : ""}`}>{children}</main>
        </div>
        {notice && <button className={styles.toast} onClick={() => setNotice("")}>{notice}<span>×</span></button>}
        {notificationOpen && <NotificationModal onClose={() => setNotificationOpen(false)} />}
      </div>
    </PrefsContext.Provider>
  );
}
