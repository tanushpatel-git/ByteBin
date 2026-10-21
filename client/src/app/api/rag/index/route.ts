import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { getRagIndexMarker, setRagIndexMarker } from "@/server/cache/rag";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const token = readBearerToken(req);
    const user = await resolveAccessTokenUser(req);
    if (!user || !token) return unauthorized();

    const body = (await req.json().catch(() => null)) as { projectId?: string; force?: boolean } | null;
    const projectId = body?.projectId;
    if (!projectId) return NextResponse.json({ success: false, message: "projectId required" }, { status: 400 });

    const project = await findProjectByIdForUser(user.id, projectId);
    if (!project) return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });

    // A recent index already describes this repo, so opening the chat does not reload and re-embed
    // the whole codebase again. `force: true` (the Index button) always re-indexes regardless.
    if (body?.force !== true) {
      const marker = await getRagIndexMarker(user.id, projectId);
      if (marker) {
        return NextResponse.json({
          success: true,
          message: `Already indexed ${marker.chunks} chunks`,
          chunks: marker.chunks,
          files: marker.files,
          skipped: true,
        });
      }
    }

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/rag/index`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ projectId }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "Could not reach RAG service" }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as { message?: string; chunks?: number; files?: number } | null;
    if (!upstream.ok) {
      return NextResponse.json({ success: false, message: payload?.message || "Indexing failed" }, { status: upstream.status || 502 });
    }

    await setRagIndexMarker(user.id, projectId, payload?.chunks ?? 0, payload?.files ?? 0);

    return NextResponse.json({ success: true, message: payload?.message ?? "Indexed", chunks: payload?.chunks, files: payload?.files });
  } catch (error) {
    return serverError(error);
  }
}
