"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageSquare, Sparkles } from "lucide-react";

const styles = {
  container: "mx-auto max-w-[800px] px-4 py-8",
  header: "flex items-center gap-3 mb-6",
  back: "inline-flex h-[34px] items-center gap-1.5 px-3 rounded-lg border border-[#deded1] bg-white/60 text-[11px] text-[#55584f]",
  title: "text-xl font-semibold text-[#252721]",
  card: "rounded-lg border border-[#deded1] bg-white/40 p-6",
  textarea: "w-full p-3 rounded-lg border border-[#deded1] bg-white text-sm resize-none",
  button: "mt-4 px-4 py-2 rounded-lg bg-[#252721] text-white text-sm hover:bg-[#3b3d35] flex items-center gap-2",
};

export function GitWorkspaceIdea() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");

  const startSession = () => {
    router.push("/dashboard/git");
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={() => router.back()} className={styles.back}>
          <ArrowLeft size={14} />
          Back
        </button>
        <h1 className={styles.title}>AI Code Modification Session</h1>
      </div>
      <div className={styles.card}>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={18} className="text-[#252721]" />
          <h2 className="text-lg font-medium text-[#252721]">Describe what you want to change</h2>
        </div>
        <p className="text-sm text-[#666960] mb-4">
          Tell the AI what modifications you'd like to make to your repository. It will analyze the codebase and propose changes.
        </p>
        <textarea
          className={styles.textarea}
          rows={6}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., Add dark mode toggle to the dashboard and save the changes to GitHub..."
        />
        <button onClick={startSession} className={styles.button}>
          <MessageSquare size={16} />
          Start AI Session
        </button>
      </div>
    </div>
  );
}
