"use client";

"use client";

import { useState } from "react";
import { ConnectedLibrariesPanel } from "./ConnectedLibrariesPanel";
import { DeveloperSeekingPanel } from "./DeveloperSeekingPanel";
import { SeekingManagementPanel } from "./SeekingManagementPanel";
import { StudentSeekingPanel } from "./StudentSeekingPanel";

const TABS = ["Find by code", "Requests", "Connected libraries", "Seeking Management"] as const;
type Tab = (typeof TABS)[number];

const styles = {
  page: "mx-auto max-w-[1060px] px-0 pb-8 pt-2 text-[#252721] max-[600px]:pt-1",
  heading:
    "mb-5 [&>p]:mb-[5px] [&>p]:text-[10px] [&>p]:font-semibold [&>p]:tracking-[.55px] [&>p]:text-[#77796f] [&>h1]:text-[clamp(27px,3vw,36px)] [&>h1]:font-medium [&>h1]:leading-[1.15] [&>h1]:tracking-[-1.3px] [&>span]:mt-[7px] [&>span]:block [&>span]:text-xs [&>span]:text-[#74776d]",
  tabs: "mb-4 flex flex-wrap gap-2",
  tab: "cursor-pointer rounded-full border px-4 py-1.5 text-[11px]",
  tabActive: "border-[#252721] bg-[#252721] text-white",
  tabIdle: "border-[#deded1] bg-transparent text-[#52554e]",
};

export function SeekingControlPanel() {
  const [tab, setTab] = useState<Tab>("Find by code");

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p>YOUR WORKSPACE</p>
        <h1>Seeking Control</h1>
        <span>Search any merchant code to connect, and manage the requests sent to yours.</span>
      </header>

      <div className={styles.tabs}>
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            className={`${styles.tab} ${tab === item ? styles.tabActive : styles.tabIdle}`}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Find by code" && <StudentSeekingPanel />}
      {tab === "Requests" && <DeveloperSeekingPanel />}
      {tab === "Connected libraries" && <ConnectedLibrariesPanel />}
      {tab === "Seeking Management" && <SeekingManagementPanel />}
    </section>
  );
}
