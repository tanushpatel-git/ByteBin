"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GitBranch, LoaderCircle, Unplug } from "lucide-react";
import { apiFetch } from "@/lib/http/api-client";
import { useToast } from "@/lib/store/useToast";

const styles = {
  container: "mx-auto max-w-[1100px] px-4 py-6",
  header: "flex items-center justify-between mb-6",
  title: "text-2xl font-semibold text-[#252721]",
  subtitle: "text-sm text-[#666960] mt-1",
  connectButton: "inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#252721] text-white text-sm hover:bg-[#3b3d35] disabled:cursor-wait disabled:opacity-60",
  section: "rounded-lg border border-[#deded1] bg-white/40 p-6",
  repoGrid: "grid grid-cols-1 md:grid-cols-2 gap-4",
  repoCard: "p-4 rounded-lg border border-[#deded1] bg-white hover:border-[#a4ab8d] cursor-pointer transition-colors",
  repoName: "font-medium text-[#252721] flex items-center gap-2",
  repoDesc: "text-xs text-[#666960] mt-1",
  repoMeta: "text-xs text-[#8a8c83] mt-2",
};

export function GitControlPanel() {
  const router = useRouter();
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [repos, setRepos] = useState<any[]>([]);
  const [connectionMessage, setConnectionMessage] = useState("");

  const loadRepos = useCallback(async () => {
    try {
      const result = await apiFetch<any>("/api/github/repos");
      if (result.success && result.repos) {
        setRepos(result.repos);
        setConnected(result.connected);
        if (!result.connected && new URLSearchParams(window.location.search).has("github")) {
          setConnectionMessage("GitHub returned to ByteBin, but the installation was not linked. Start Connect GitHub again and complete the GitHub install or update flow.");
        }
      } else {
        setConnectionMessage(result.message || "Could not check the GitHub connection.");
      }
    } catch {
      setConnected(false);
      setConnectionMessage("Could not check the GitHub connection. Check that ByteBin’s server is running, then reload this page.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  const connectGitHub = async () => {
    if (connecting) return;
    setConnecting(true);
    try {
      const result = await apiFetch<{ url: string }>("/api/github/auth");
      if (!result.success) {
        toast.show(result.message, "error");
        return;
      }
      if (!result.url || !result.url.startsWith("https://github.com/apps/")) {
        toast.show("GitHub connection could not start. Check the GitHub App configuration.", "error");
        return;
      }
      window.location.assign(result.url);
    } finally {
      setConnecting(false);
    }
  };

  const connectButton = (
    <button type="button" onClick={connectGitHub} disabled={connecting} className={styles.connectButton}>
      {connecting ? <LoaderCircle size={16} className="animate-spin" /> : <GitBranch size={16} />}
      {connecting ? "Connecting…" : "Connect GitHub"}
    </button>
  );

  const disconnectGitHub = async () => {
    if (disconnecting) return;
    const confirmed = window.confirm(
      "Disconnect GitHub from ByteBin? This will uninstall ByteBin’s GitHub App from every connected GitHub account and revoke its access to the repositories authorized in those installations. You can reconnect later."
    );
    if (!confirmed) return;

    setDisconnecting(true);
    try {
      const result = await apiFetch<{ success: boolean; message?: string }>("/api/github/disconnect", {
        method: "DELETE",
      });
      if (!result.success) throw new Error(result.message || "Could not disconnect GitHub.");
      setConnected(false);
      setRepos([]);
      setConnectionMessage("GitHub has been disconnected and its repository access revoked.");
      toast.show("GitHub disconnected", "success");
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "Could not disconnect GitHub.", "error");
    } finally {
      setDisconnecting(false);
    }
  };

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("github");
    const messages: Record<string, string> = {
      connected: "GitHub is connected. Your installed repositories are listed below.",
      "setup-incomplete": "GitHub did not return an installation ID or a valid connection state. Start the installation from this page and finish the GitHub flow.",
      "approval-requested": "GitHub requested approval from the account owner. The installation will be available after approval.",
      "callback-error": "GitHub returned to ByteBin, but saving the installation failed. Check the Next.js server logs for the callback error.",
    };
    if (status && messages[status]) setConnectionMessage(messages[status]);
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Git Control</h1>
          <p className={styles.subtitle}>Connect GitHub, browse repositories, and edit with AI</p>
        </div>
        {connected ? (
          <button
            type="button"
            onClick={disconnectGitHub}
            disabled={disconnecting}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d8b8aa] px-4 py-2 text-sm text-[#7a3e2c] hover:bg-[#fff8f4] disabled:cursor-wait disabled:opacity-60"
          >
            {disconnecting ? <LoaderCircle size={16} className="animate-spin" /> : <Unplug size={16} />}
            {disconnecting ? "Disconnecting…" : "Disconnect GitHub"}
          </button>
        ) : connectButton}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <LoaderCircle className="animate-spin" size={24} />
        </div>
      ) : !connected ? (
        <div className={styles.section}>
          {connectionMessage && <p role="status" className="mb-4 rounded-md border border-[#d8b8aa] bg-[#fff8f4] px-3 py-2 text-xs text-[#7a3e2c]">{connectionMessage}</p>}
          <div className="text-center py-8">
            <GitBranch size={48} className="mx-auto text-[#8a8c83] mb-4" />
            <h2 className="text-lg font-medium text-[#252721] mb-2">Connect your GitHub account</h2>
            <p className="text-sm text-[#666960] mb-6">
              Connect GitHub once to see all your accessible repositories and edit them with AI
            </p>
            <div className="flex justify-center">{connectButton}</div>
          </div>
        </div>
      ) : (
        <div>
          {connectionMessage && <p role="status" className="mb-4 rounded-md border border-[#b9c0a7] bg-[#f4f5ed] px-3 py-2 text-xs text-[#4d5440]">{connectionMessage}</p>}
          <h2 className="text-lg font-medium mb-4 text-[#252721]">Your Repositories</h2>
          <div className={styles.repoGrid}>
            {repos.map((repo) => (
              <div
                key={repo.id}
                onClick={() => router.push(`/dashboard/git/${repo.id}`)}
                className={styles.repoCard}
              >
                <div className={styles.repoName}>
                  <GitBranch size={16} />
                  {repo.full_name}
                </div>
                {repo.description && <p className={styles.repoDesc}>{repo.description}</p>}
                <div className={styles.repoMeta}>
                  {repo.private ? "Private" : "Public"} • {repo.default_branch}
                </div>
              </div>
            ))}
          </div>
          {repos.length === 0 && (
            <div className="text-center py-8 text-[#666960]">
              No repositories found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
