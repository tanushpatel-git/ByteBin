"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";

const styles = {
  container: "mx-auto max-w-[1000px] px-4 py-6",
  header: "flex items-center justify-between mb-6",
  topLeft: "flex items-center gap-3",
  back: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f]",
  title: "text-lg font-semibold text-[#252721]",
  actions: "flex items-center gap-2",
  acceptBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg bg-green-600 text-white text-[11px]",
  rejectBtn: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-red-300 bg-red-50 text-red-700 text-[11px]",
  card: "rounded-lg border border-[#deded1] bg-white/40 p-4 mb-4",
  fileName: "font-mono text-sm text-[#252721] mb-2",
  diff: "font-mono text-xs bg-[#1e1e1e] text-green-400 p-3 rounded overflow-auto",
};

export default function GitDiffPage() {
  const params = useParams<{ repoId: string }>();
  const router = useRouter();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.topLeft}>
          <button onClick={() => router.back()} className={styles.back}>
            <ArrowLeft size={14} />
            Back
          </button>
          <h1 className={styles.title}>Review Changes</h1>
        </div>
        <div className={styles.actions}>
          <button className={styles.rejectBtn}>
            <X size={14} />
            Reject
          </button>
          <button className={styles.acceptBtn}>
            <Check size={14} />
            Accept Changes
          </button>
        </div>
      </div>
      <div className={styles.card}>
        <div className={styles.fileName}>src/components/Dashboard.jsx</div>
        <div className={styles.diff}>
          <div className="text-gray-400">@@ -1,10 +1,15 @@</div>
          <div className="text-red-400">- const title = "Old Title";</div>
          <div className="text-green-400">+ const title = "New Title";</div>
          <div> </div>
          <div className="text-green-400">+ const [darkMode, setDarkMode] = useState(false);</div>
        </div>
      </div>
    </div>
  );
}
