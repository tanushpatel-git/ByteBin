import { after, NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import {
  findActivePreviewSession,
  findPreviewSession,
} from "@/server/preview/preview-session.repository";
import {
  PreviewRequestError,
  publicPreviewSession,
  requestPreviewSession,
  startPreviewSession,
  stopPreviewSession,
} from "@/server/preview/projectRunner";

type RouteContext = { params: Promise<{ workspaceId: string }> };

/** Starts (or returns the existing) preview. Clone/install/start continue after the response. */
export async function POST(req: NextRequest, { params }: RouteContext) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { workspaceId: repoId } = await params;
    const body = (await req.json().catch(() => null)) as { branch?: unknown } | null;
    const branch = typeof body?.branch === "string" ? body.branch : undefined;

    const result = await requestPreviewSession(user.id, repoId, branch);
    if (result.created) {
      const sessionId = result.session.id;
      after(async () => {
        await startPreviewSession(sessionId);
      });
    }

    return NextResponse.json({
      success: true,
      started: result.created,
      session: publicPreviewSession(result.session),
    });
  } catch (error) {
    if (error instanceof PreviewRequestError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    return serverError(error);
  }
}

/** Polled by the workspace panel until the background starter reaches `running` or `failed`. */
export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { workspaceId: repoId } = await params;
    const sessionId = req.nextUrl.searchParams.get("sessionId");
    const session = sessionId
      ? await findPreviewSession(user.id, sessionId)
      : await findActivePreviewSession(user.id, repoId);
    if (sessionId && session && session.repo_id !== repoId) {
      return NextResponse.json({ success: false, message: "Preview not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, session: session ? publicPreviewSession(session) : null });
  } catch (error) {
    return serverError(error);
  }
}

/** Stops and deletes the sandbox so it stops consuming Vercel's concurrency allowance. */
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { workspaceId: repoId } = await params;
    const sessionId = req.nextUrl.searchParams.get("sessionId");
    const session = sessionId
      ? await findPreviewSession(user.id, sessionId)
      : await findActivePreviewSession(user.id, repoId);
    if (!session || (sessionId && session.repo_id !== repoId)) {
      return NextResponse.json({ success: false, message: "Preview not found" }, { status: 404 });
    }

    const stopped = await stopPreviewSession(user.id, session.id);
    return NextResponse.json({ success: true, session: stopped ? publicPreviewSession(stopped) : null });
  } catch (error) {
    return serverError(error);
  }
}
