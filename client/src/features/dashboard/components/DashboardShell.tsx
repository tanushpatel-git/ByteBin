"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { useNotifications } from "../hooks/useNotifications";
import { DashboardSidebar } from "./DashboardSidebar";
import { NotificationModal } from "./NotificationModal";
import { SessionTransition } from "./SessionTransition";

const styles = {
  app: "min-h-screen bg-[#f5f2e9] text-[12px] text-[#171916] [--line:#e9e2d3]",
  frame: "grid min-h-screen grid-cols-[236px_minmax(0,1fr)] max-[850px]:grid-cols-1",
  main: "mx-auto my-0 w-full min-w-0 max-w-[1760px] px-[25px] py-[25px] pb-8 max-[1180px]:px-[18px] max-[850px]:px-4 max-[850px]:pb-24 max-[560px]:px-3.5",
  toast: "fixed bottom-[22px] right-6 z-20 flex max-w-[calc(100vw-40px)] cursor-pointer items-center gap-[18px] rounded-[9px] border border-[#e8e3d8] bg-[#252721] px-4 py-3 text-xs text-white shadow-[0_8px_30px_#0002] [&>span]:text-base",
};

function dashboardPageTitle(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/library")) return "Your Library";
  if (pathname === "/dashboard/git") return "Git Control";
  if (pathname === "/dashboard/commits") return "Commit Finder";
  if (pathname.startsWith("/dashboard/assistant")) return "AI Assistant";
  if (pathname.startsWith("/dashboard/seeking-control")) return "Connections";
  if (pathname.startsWith("/dashboard/notifications")) return "Activity";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  if (pathname.startsWith("/dashboard/git/") && pathname.includes("/diff")) return "Code Changes";
  if (pathname.startsWith("/dashboard/git/")) return "Repository Workspace";
  return "Workspace";
}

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
        <div className={`${styles.frame}${isGitWorkspace ? " !h-dvh !min-h-0 overflow-hidden" : ""}`}>
          <DashboardSidebar
            name={user?.name || "Tanush Patel"}
            email={user?.email}
            avatarData={user.avatarUrl}
            notificationsEnabled={notificationsEnabled}
            hasUnread={hasUnread}
            onNotificationsClick={() => setNotificationOpen(true)}
          />
          <main className={`${styles.main}${isGitWorkspace ? " min-h-0 overflow-hidden" : ""}`}>
            {!isGitWorkspace && (
              <div aria-label={`${dashboardPageTitle(pathname)} dashboard section`} className="mb-6 flex items-center gap-3 border-b border-[#e8e3d8] pb-4">
                <span className="h-9 w-1 rounded-full bg-[#4f806b]" />
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[.2em] text-[#8b8b7f]">ByteBin workspace</p>
                  <p className="mt-0.5 font-serif text-[32px] italic leading-none tracking-[-1px] text-[#315c4d] sm:text-[40px] md:text-[44px]">{dashboardPageTitle(pathname)}</p>
                </div>
              </div>
            )}
            {children}
          </main>
        </div>
        {notice && <button className={styles.toast} onClick={() => setNotice("")}>{notice}<span>×</span></button>}
        {notificationOpen && <NotificationModal onClose={() => setNotificationOpen(false)} />}
      </div>
    </PrefsContext.Provider>
  );
}
