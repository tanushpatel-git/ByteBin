import { NextRequest, NextResponse } from "next/server";
import { findRefreshTokenUserId, revokeAllRefreshTokens, revokeRefreshToken } from "@/server/auth/refresh-tokens";
import { clearRefreshCookie } from "@/server/auth/session";
import { readRefreshCookie, serverError } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/**
 * Revokes the refresh token server-side and clears the cookie; the client drops the access token
 * from memory. Pass `{ scope: "all" }` to end every session for the user.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const scope = body?.scope === "all" ? "all" : "current";
    const response = NextResponse.json({ success: true, scope });

    const presented = readRefreshCookie(req);

    if (scope === "all") {
      // Resolve the owner from the refresh token, not the access token: "log out everywhere" has to
      // work on a session whose access token has already expired.
      const userId = await findRefreshTokenUserId(presented);
      if (userId) await revokeAllRefreshTokens(userId, "logout-all");
      return clearRefreshCookie(response);
    }

    await revokeRefreshToken(presented, "logout");
    return clearRefreshCookie(response);
  } catch (error) {
    return serverError(error);
  }
}