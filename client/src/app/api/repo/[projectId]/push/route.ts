import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { invalidateLibraryCache } from "@/server/cache/library";
import { clearRagIndexMarker } from "@/server/cache/rag";

export const dynamic = "force-dynamic";

type PushBody = { subFileName?: string; files?: Record<string, unknown> };
type PushUpstream = {
  message?: string;
  push?: { commitMessage?: string; prDescription?: string; fileCount?: number };
} | null;

/**
 * Pushes the edited files of one repo (or one of its sub repos) to the push pipeline. The caller may
 * only push to their own repo: the Postgres row is checked against the signed-in user first, then the
 * request is relayed to the gateway — carrying the caller's own bearer token so the downstream service
 * verifies identity itself rather than trusting anything we forward. The repo/sub is addressed by name
 * (`mainFileName`/`subFileName`), which is what the push service matches on.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const token = readBearerToken(req);
    const user = await resolveAccessTokenUser(req);
    if (!user || !token) return unauthorized();

    const { projectId } = await params;

    const project = await findProjectByIdForUser(user.id, projectId);
    if (!project) {
      return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });
    }

    const body = (await req.json().catch(() => null)) as PushBody | null;
    const subFileName = typeof body?.subFileName === "string" && body.subFileName.trim() ? body.subFileName.trim() : undefined;
    const files = body?.files;

    if (!files || typeof files !== "object" || Array.isArray(files) || Object.keys(files).length === 0) {
      return NextResponse.json({ success: false, message: "No files provided" }, { status: 400 });
    }

    for (const [path, content] of Object.entries(files)) {
      if (typeof content !== "string") {
        return NextResponse.json({ success: false, message: `Invalid content for file: ${path}` }, { status: 400 });
      }
    }

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/push/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mainFileName: project.name, subFileName, files }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "We couldn’t reach the push service. Please try again." }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as PushUpstream;

    if (!upstream.ok) {
      return NextResponse.json(
        { success: false, message: payload?.message || "We couldn’t push that code. Please try again." },
        { status: upstream.status || 502 },
      );
    }

    // The push pipeline rewrote the file tree (and possibly the commit/PR text), so anything the
    // Library or the code viewer cached for this repo is now stale.
    await invalidateLibraryCache(user.id, project.id);
    // The indexed vector store now describes code that no longer exists.
    await clearRagIndexMarker(user.id, project.id);

    return NextResponse.json({
      success: true,
      message: payload?.message ?? "Code pushed successfully",
      push: payload?.push ?? null,
    });
  } catch (error) {
    return serverError(error);
  }
}
