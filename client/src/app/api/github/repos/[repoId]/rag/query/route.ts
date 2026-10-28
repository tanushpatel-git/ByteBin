import { NextRequest, NextResponse } from "next/server";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { getAuthorizedRepo } from "@/server/github/app";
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

    const body = await req.json().catch(() => null);
    const question = body?.question?.trim();
    if (!question) return NextResponse.json({ success: false, message: "question required" }, { status: 400 });

    const projectId = `github:${repoId}`;
    let upstream: Response;
    try {
      const backendUrl = serverEnv.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8008";
      upstream = await fetch(`${backendUrl}/api/rag/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ projectId, question, history: body?.history || [] }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "Could not reach RAG service" }, { status: 502 });
    }

    const payload = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return NextResponse.json({ success: false, message: (payload as any)?.message || "Query failed" }, { status: upstream.status || 502 });
    }

    return NextResponse.json({ success: true, ...(payload || {}) });
  } catch (error) {
    return serverError(error);
  }
}
