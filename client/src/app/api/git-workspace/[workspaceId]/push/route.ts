import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { getAuthorizedRepo, getInstallationToken } from "@/server/github/app";
import { query } from "@/server/db/connect";

async function githubFetch(path: string, token: string, method = "GET", body?: any) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "ByteBin",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { workspaceId: repoId } = await params;
    const repo = await getAuthorizedRepo(user.id, repoId);
    if (!repo) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });

    const body = await req.json().catch(() => null);
    const changes = Array.isArray(body?.changes) ? body.changes : [];
    if (changes.length === 0) return NextResponse.json({ success: false, message: "No changes to push" }, { status: 400 });

    const branch = body?.branch || repo.default_branch || "main";
    const message = body?.message || `Update files via ByteBin\n\n${changes.map((c: any) => `- ${c.path}`).join("\n")}`;

    const token = await getInstallationToken(repo.github_installation_id);
    const owner = repo.owner;
    const repoName = repo.name;

    const refData: any = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${encodeURIComponent(branch)}`, token);
    const baseCommitSha = refData.object.sha;
    const commitData: any = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits/${baseCommitSha}`, token);
    const baseTreeSha = commitData.tree.sha;

    const treeEntries = [];
    for (const change of changes) {
      if (!change?.path || typeof change?.content !== "string") continue;
      const blob: any = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/blobs`, token, "POST", {
        content: change.content,
        encoding: "utf-8",
      });
      treeEntries.push({
        path: change.path,
        mode: "100644",
        type: "blob",
        sha: blob.sha,
      });
    }

    if (treeEntries.length === 0) return NextResponse.json({ success: false, message: "No valid file changes" }, { status: 400 });

    const newTree: any = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/trees`, token, "POST", {
      base_tree: baseTreeSha,
      tree: treeEntries,
    });

    const newCommit: any = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits`, token, "POST", {
      message,
      tree: newTree.sha,
      parents: [baseCommitSha],
    });

    await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/refs/heads/${encodeURIComponent(branch)}`, token, "PATCH", {
      sha: newCommit.sha,
    });

    try {
      await query(
        `INSERT INTO git_push_history (workspace_id, user_id, branch, commit_sha, status, message)
         VALUES ((SELECT id FROM git_workspaces WHERE repo_id = $1 AND user_id = $2 LIMIT 1),
                 $2, $3, $4, 'success', $5)`,
        [repo.id, user.id, branch, newCommit.sha, message],
      ).catch(() => {});
    } catch {}

    return NextResponse.json({ success: true, commitSha: newCommit.sha, branch, htmlUrl: repo.html_url });
  } catch (error) {
    console.error("push error", error);
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Push failed" }, { status: 500 });
  }
}
