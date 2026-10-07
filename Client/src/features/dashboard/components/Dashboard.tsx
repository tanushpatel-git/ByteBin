"use client";

import { useEffect, useMemo, useState } from "react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthUser } from "@/lib/store/auth-slice";
import { results, type Metric, type Scale } from "../data";
import styles from "./Dashboard.module.css";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardSidebar } from "./DashboardSidebar";
import { SummaryStrip, ScoreCards } from "./Overview";
import { PerformancePanel, RadarPanel } from "./Charts";
import { InsightsPanel, RightRail } from "./Insights";
import { ResultsTable } from "./ResultsTable";
import { SettingsPanel } from "./SettingsPanel";

export default function Dashboard() {
  const user = useAppSelector(selectAuthUser);
  const [metric, setMetric] = useState<Metric>("Accuracy");
  const [scale, setScale] = useState<Scale>("All");
  const [category, setCategory] = useState<"All Results" | "Classification" | "Regression">("All Results");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [avatarData, setAvatarData] = useState("");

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
