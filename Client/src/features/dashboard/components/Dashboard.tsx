"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { results, type Metric, type Scale } from "../data";
const styles = {
  app: "min-h-screen bg-[#fbfaf3] text-[12px] text-[#171916] [--line:#deded1]",
  frame: "grid min-h-[calc(100vh-62px)] grid-cols-[226px_minmax(0,1fr)] max-[1180px]:grid-cols-[190px_minmax(0,1fr)] max-[850px]:grid-cols-1 max-[560px]:min-h-[calc(100vh-56px)]",
  main: "mx-auto my-0 w-full min-w-0 max-w-[1760px] px-[25px] py-[19px] pb-6 max-[1180px]:px-[18px] max-[850px]:px-4 max-[850px]:pb-7 max-[560px]:px-3.5",
  intro: "flex min-h-[120px] items-start justify-between [&_h1]:m-0 [&_h1]:text-[clamp(28px,3vw,37px)] [&_h1]:font-medium [&_h1]:leading-[1.12] [&_h1]:tracking-[-1.7px] max-[560px]:min-h-[110px] max-[560px]:[&_h1]:max-w-[360px] max-[560px]:[&_h1]:text-[29px]",
  welcome: "mb-1 text-xs text-[#64675e] [&_strong]:font-medium [&_strong]:text-[#262822]",
  subtitle: "mt-1.5 text-xs leading-[1.55] text-[#68706c] max-[560px]:max-w-[340px] max-[560px]:text-[11px]",
  desktopBreak: "max-[560px]:hidden",
  doodle: "mr-[18px] flex -rotate-[7deg] items-center gap-[13px] text-[#20221d] max-[560px]:hidden [&_span]:grid [&_span]:size-[50px] [&_span]:-rotate-[9deg] [&_span]:place-items-center [&_span]:rounded-lg [&_span]:border-2 [&_span]:border-[#282a24] [&_span]:text-[23px] [&_b]:text-[13px] [&_b]:leading-[1.35]",
  toolbar: "my-[14px] mb-3 flex items-center gap-3 max-[850px]:flex-wrap max-[560px]:gap-[7px]",
  tabs: "flex h-[37px] min-w-[300px] flex-1 items-center rounded-[22px] border border-[#deded1] p-[3px] max-[850px]:basis-full max-[560px]:min-w-0 max-[560px]:justify-between [&_button]:flex [&_button]:h-[30px] [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-[7px] [&_button]:whitespace-nowrap [&_button]:rounded-[18px] [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-[14px] [&_button]:text-[10px] [&_button]:text-[#52554e] max-[560px]:[&_button]:px-[9px] max-[560px]:[&_button]:text-[9px] [&_small]:grid [&_small]:size-5 [&_small]:place-items-center [&_small]:rounded-full [&_small]:bg-[#eeede4] [&_small]:text-[9px] [&_small]:text-[#52554e]",
  activeTab: "!bg-[#252721] !text-white",
  select: "flex h-[38px] w-[23%] min-w-[180px] items-center gap-[11px] rounded-lg border border-[#deded1] bg-white/20 px-[11px] max-[1180px]:min-w-[150px] max-[850px]:w-auto max-[850px]:flex-1 max-[560px]:h-9 max-[560px]:min-w-0 [&>span]:text-[19px] [&_small]:block [&_small]:text-[9px] [&_small]:text-[#6d7068] [&_select]:w-full [&_select]:max-w-[185px] [&_select]:border-0 [&_select]:bg-transparent [&_select]:pb-0 [&_select]:pl-0 [&_select]:pr-[18px] [&_select]:pt-0.5 [&_select]:text-[10px] [&_select]:text-[#4e514a] max-[560px]:[&_select]:max-w-[100px] max-[560px]:[&_select]:text-[9px]",
  viewToggle: "ml-auto flex h-[38px] items-center gap-[7px] rounded-lg border border-[#deded1] px-2 text-[#65685f] max-[850px]:ml-auto max-[560px]:hidden [&>span]:mr-[3px] [&>span]:text-[10px] [&_button]:size-[27px] [&_button]:cursor-pointer [&_button]:rounded-md [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-base [&_button]:text-[#45483f] [&_button:first-of-type]:bg-[#eeede3]",
  analyticsGrid: "mt-[11px] grid grid-cols-[minmax(0,2.1fr)_minmax(260px,1.06fr)_minmax(220px,.8fr)] gap-[10px] max-[1180px]:grid-cols-[minmax(0,1.7fr)_minmax(240px,1fr)] max-[850px]:grid-cols-2 max-[560px]:grid-cols-1",
  lowerGrid: "mt-[11px] grid grid-cols-[minmax(0,2.9fr)_minmax(220px,.7fr)] gap-[10px] max-[850px]:grid-cols-1",
  toast: "fixed bottom-[22px] right-6 z-20 flex max-w-[calc(100vw-40px)] cursor-pointer items-center gap-[18px] rounded-[9px] border border-[#deded1] bg-[#252721] px-4 py-3 text-xs text-white shadow-[0_8px_30px_#0002] [&>span]:text-base",
};
import { DashboardHeader } from "./DashboardHeader";
import { DashboardSidebar } from "./DashboardSidebar";
import { SummaryStrip, ScoreCards } from "./Overview";
import { PerformancePanel, RadarPanel } from "./Charts";
import { InsightsPanel, RightRail } from "./Insights";
import { ResultsTable } from "./ResultsTable";
import { SettingsPanel } from "./SettingsPanel";
import { SessionTransition } from "./SessionTransition";

export default function Dashboard() {
  const user = useAppSelector(selectAuthUser);
  const authReady = useAppSelector(selectAuthReady);
  const router = useRouter();
  const [metric, setMetric] = useState<Metric>("Accuracy");
  const [scale, setScale] = useState<Scale>("All");
  const [category, setCategory] = useState<"All Results" | "Classification" | "Regression">("All Results");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [avatarData, setAvatarData] = useState("");

  useEffect(() => {
    if (authReady && !user) router.replace("/login?redirect=%2Fdashboard");
  }, [authReady, router, user]);

  useEffect(() => {
    setNotificationsEnabled(window.localStorage.getItem("bytebin:notifications-enabled") !== "false");
    setAvatarData(window.localStorage.getItem("bytebin:profile-avatar") ?? "");
  }, []);

  const filtered = useMemo(() => results.filter((row) => {
    const categoryMatch = category === "All Results" || row.type === category;
    const scaleMatch = scale === "All" || (scale === "No Scaling" ? !row.scaling : row.scaler === scale);
    return categoryMatch && scaleMatch && row.name.toLowerCase().includes(search.toLowerCase());
  }), [category, scale, search]);

  function exportCsv() {
    const lines = [["Model", "Scaling", "Scaler", "Accuracy", "Precision", "Recall", "F1 Score"], ...filtered.map((row) => [row.name, row.scaling ? "Yes" : "No", row.scaler, row.accuracy, row.precision, row.recall, row.f1])];
    const csv = lines.map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "bytebin-model-results.csv"; link.click(); URL.revokeObjectURL(url);
  }

  function selectSection(item: string) {
    if (item === "Dashboard" || item === "Settings") setActiveSection(item);
    else setNotice(`${item} is coming soon.`);
  }

  function updateNotifications(enabled: boolean) {
    setNotificationsEnabled(enabled);
    window.localStorage.setItem("bytebin:notifications-enabled", String(enabled));
  }

  function updateAvatar(avatar: string) {
    setAvatarData(avatar);
    window.localStorage.setItem("bytebin:profile-avatar", avatar);
  }

  if (!authReady || !user) {
    return <SessionTransition state={authReady ? "redirecting" : "connecting"} />;
  }

  return (
    <div className={styles.app}>
      <DashboardHeader name={user?.name || "Amaan"} avatarData={avatarData} notificationsEnabled={notificationsEnabled} onNotificationsClick={() => setNotice(notificationsEnabled ? "Notification alerts are on. Manage them in Settings." : "Notification alerts are off. Manage them in Settings.")} onSettingsClick={() => setActiveSection("Settings")} />
      <div className={styles.frame}>
        <DashboardSidebar onSelect={selectSection} active={activeSection} />
        <main className={styles.main}>
          {activeSection === "Settings" ? <SettingsPanel key={user ? `${user.id}:${user.role}` : "loading"} user={user} avatarData={avatarData} onAvatarChange={updateAvatar} notificationsEnabled={notificationsEnabled} onNotificationsChange={updateNotifications} /> : <>
          <section className={styles.intro}>
            <div><p className={styles.welcome}>Welcome back, <strong>{user?.name?.split(" ")[0] || "Amaan"}</strong> 👋</p><h1>Model Comparison Dashboard</h1><p className={styles.subtitle}>Compare machine learning models, with and without scaling,<br className={styles.desktopBreak} /> and find the best performer for your data.</p></div>
            <div className={styles.doodle} aria-hidden="true"><span>▤</span><b>Smarter<br />Comparisons<br />Better Results</b></div>
          </section>
          <SummaryStrip />
          <section className={styles.toolbar}>
            <div className={styles.tabs}>{(["All Results", "Classification", "Regression"] as const).map((tab) => <button key={tab} className={category === tab ? styles.activeTab : ""} onClick={() => setCategory(tab)}>{tab}{tab !== "All Results" && <small>{tab === "Classification" ? "12" : "4"}</small>}</button>)}</div>
            <label className={styles.select}><span>⚙</span><div><small>Metrics</small><select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>{["Accuracy", "Precision", "Recall", "F1 Score"].map((item) => <option key={item}>{item}</option>)}</select></div></label>
            <label className={styles.select}><span>▽</span><div><small>Scaling</small><select value={scale} onChange={(event) => setScale(event.target.value as Scale)}>{["All", "No Scaling", "MinMaxScaler", "StandardScaler"].map((item) => <option key={item}>{item}</option>)}</select></div></label>
            <div className={styles.viewToggle}><span>View</span><button aria-label="Grid view">▦</button><button aria-label="List view">☷</button><button aria-label="Chart view">▥</button></div>
          </section>
          <ScoreCards />
          <section className={styles.analyticsGrid}>
            <PerformancePanel metric={metric} />
            <RadarPanel />
            <InsightsPanel onHint={() => setNotice("Try changing the scaling filter to compare model results.")} />
          </section>
          <section className={styles.lowerGrid}>
            <ResultsTable rows={filtered} search={search} onSearch={setSearch} onExport={exportCsv} />
            <RightRail onAction={(action) => setNotice(`${action} is ready to connect to your analysis.`)} />
          </section>
          </>}
          {notice && <button className={styles.toast} onClick={() => setNotice("")}>{notice}<span>×</span></button>}
        </main>
      </div>
    </div>
  );
}
