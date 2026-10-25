import { apiFetch } from "@/lib/http/api-client";

export async function getGitHubAuthUrl() {
  const result = await apiFetch<{ success: boolean; url: string }>("/api/github/auth");
  return result;
}

export async function getGitHubRepos() {
  const result = await apiFetch<{ success: boolean; repos: any[] }>("/api/github/repos");
  return result;
}

export async function createGitWorkspace(repoId: string) {
  const result = await apiFetch<{ success: boolean; workspace: any; files: any[] }>("/api/git-workspace", {
    method: "POST",
    body: JSON.stringify({ repoId }),
  });
  return result;
}

export async function getWorkspaceFile(workspaceId: string, path: string) {
  const result = await apiFetch<{ success: boolean; content: string }>(`/api/git-workspace/${workspaceId}/file?path=${encodeURIComponent(path)}`);
  return result;
}

export async function askAIToEdit(workspaceId: string, prompt: string) {
  const result = await apiFetch<{ success: boolean; message: string }>(`/api/git-workspace/${workspaceId}/ai/edit`, {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
  return result;
}

export async function pushWorkspaceChanges(workspaceId: string, options: { branch?: string; createPR?: boolean } = {}) {
  const result = await apiFetch<{ success: boolean; message: string; prUrl?: string }>(`/api/git-workspace/${workspaceId}/push`, {
    method: "POST",
    body: JSON.stringify(options),
  });
  return result;
}
