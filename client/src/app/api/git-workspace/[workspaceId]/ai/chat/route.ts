import { NextRequest, NextResponse } from "next/server";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { getAuthorizedRepo } from "@/server/github/app";
import { serverEnv } from "@/lib/env";
import { query } from "@/server/db/connect";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const token = readBearerToken(req);
    if (!token) return unauthorized();

    const { workspaceId: repoId } = await params;
    const repo = await getAuthorizedRepo(user.id, repoId);
    if (!repo) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });

    const body = await req.json().catch(() => null);
    const message = body?.message?.trim();
    if (!message) {
      return NextResponse.json({ success: false, message: "message required" }, { status: 400 });
    }

    const projectId = `github:${repoId}`;
    let upstream: Response;
    try {
      const backendUrl = serverEnv.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8008";
      upstream = await fetch(`${backendUrl}/api/rag/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          projectId,
          message,
          history: body?.history || [],
          filePath: body?.filePath,
          fileContent: body?.fileContent,
        }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "Could not reach AI service" }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as {
      success?: boolean;
      mode?: "chat" | "clarify" | "edit";
      answer?: string;
      message?: string;
      filePath?: string;
      originalContent?: string;
      updatedContent?: string;
    } | null;
    if (!upstream.ok) {
      return NextResponse.json({ success: false, message: payload?.message || "Chat failed" }, { status: upstream.status || 502 });
    }

    if (payload?.mode === "edit") {
      try {
        await query(
          `INSERT INTO git_ai_sessions (workspace_id, user_id, prompt, status, changes)
           VALUES ((SELECT id FROM git_workspaces WHERE repo_id = $1 AND user_id = $2 LIMIT 1),
                   $2, $3, 'pending', $4::jsonb)
           ON CONFLICT DO NOTHING`,
          [
            repo.id,
            user.id,
            message,
            JSON.stringify({
              filePath: body?.filePath,
              originalContent: payload.originalContent,
              proposedContent: payload.updatedContent,
            }),
          ],
        ).catch(() => {});
      } catch {}
    }

    return NextResponse.json({ success: true, ...(payload || {}) });
  } catch (error) {
    return serverError(error);
  }
}
