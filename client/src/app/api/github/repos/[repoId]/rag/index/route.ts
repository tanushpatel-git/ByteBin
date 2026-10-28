import { NextRequest, NextResponse } from "next/server";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { getAuthorizedRepo, loadRepositoryTree, readRepositoryFile } from "@/server/github/app";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ repoId: string }> }
) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const token = readBearerToken(req);
    if (!token) return unauthorized();

    const { repoId } = await params;
    const repo = await getAuthorizedRepo(user.id, repoId);
    if (!repo) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const maxFiles = typeof body.maxFiles === "number" ? body.maxFiles : 200;
    const branch = body.branch || repo.default_branch;

    const tree = await loadRepositoryTree(user.id, repoId, branch);
    if (!tree) return NextResponse.json({ success: false, message: "Could not load repository tree" }, { status: 500 });

    const filesToRead = tree.files
      .filter((f: any) => {
        const p = f.path.toLowerCase();
        if (p.includes("node_modules/")) return false;
        if (p.endsWith(".lock")) return false;
        if (p.endsWith(".png") || p.endsWith(".jpg") || p.endsWith(".jpeg") || p.endsWith(".gif") || p.endsWith(".ico") || p.endsWith(".svg")) return false;
        if (p.endsWith(".zip") || p.endsWith(".tar") || p.endsWith(".gz")) return false;
        return true;
      })
      .slice(0, maxFiles);

    const files: Array<{ path: string; content: string }> = [];
    for (const f of filesToRead) {
      try {
        const content = await readRepositoryFile(user.id, repoId, f.path, branch);
        if (typeof content === "string" && content.length > 0 && content.length < 200000) {
          files.push({ path: f.path, content });
        }
      } catch (e) {
        // skip unreadable files
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ success: false, message: "No readable files found to index" }, { status: 400 });
    }

    const projectId = `github:${repoId}`;
    let upstream: Response;
    try {
      const backendUrl = serverEnv.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8008";
      upstream = await fetch(`${backendUrl}/api/rag/index`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ projectId, files }),
      });
    } catch (e) {
      console.error("index upstream error", e);
      return NextResponse.json({ success: false, message: "Could not reach RAG service" }, { status: 502 });
    }

    const payload = await upstream.json().catch((e) => {
      console.error("index upstream parse error", e);
      return null;
    });
    if (!upstream.ok || (payload as any)?.success === false) {
      const failure = payload as { message?: string; error?: string } | null;
      const message = [failure?.message || "Indexing failed", failure?.error].filter(Boolean).join(": ");
      return NextResponse.json({ success: false, message }, { status: upstream.ok ? 502 : upstream.status || 502 });
    }

    const indexedFiles = (payload as any)?.files;
    return NextResponse.json({
      ...(payload || {}),
      success: true,
      projectId,
      filesIndexed: typeof indexedFiles === "number" ? indexedFiles : files.length,
    });
  } catch (error) {
    return serverError(error);
  }
}
