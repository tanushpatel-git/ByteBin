import { NextRequest, NextResponse } from "next/server";
import { findRefreshTokenSessionId, listActiveSessions } from "@/server/auth/refresh-tokens";
import { readRefreshCookie, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/** Every live session for the caller, so they can tell "Chrome laptop" from "Mobile" and kill one. */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const sessions = await listActiveSessions(user.id);

    const current = await findRefreshTokenSessionId(readRefreshCookie(req));

    return NextResponse.json({ success: true, sessions: sessions.map((session) => ({ ...session, current: session.id === current })) });
  } catch (error) {
    return serverError(error);
  }
}