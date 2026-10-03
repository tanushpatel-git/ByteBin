import { NextRequest, NextResponse } from "next/server";
import { listActiveSessions } from "@/server/auth/refresh-tokens";
import { hashRefreshToken } from "@/server/auth/refresh-token-secret";
import connectDb from "@/server/db/connect";
import { RefreshToken } from "@/server/db/models/refresh-token.model";
import { readRefreshCookie, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/** Every live session for the caller, so they can tell "Chrome laptop" from "Mobile" and kill one. */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const sessions = await listActiveSessions(user.id);

    await connectDb();
    const presented = readRefreshCookie(req);
    const current = presented
      ? ((await RefreshToken.findOne({ tokenHash: hashRefreshToken(presented) }).select("_id"))?._id?.toString() ?? null)
      : null;

    return NextResponse.json({ success: true, sessions: sessions.map((session) => ({ ...session, current: session.id === current })) });
  } catch (error) {
    return serverError(error);
  }
}