import { NextRequest, NextResponse } from "next/server";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { rotateRefreshToken } from "@/server/auth/refresh-tokens";
import { clearRefreshCookie, setRefreshCookie } from "@/server/auth/session";
import { getSessionUserById } from "@/server/auth/get-session-user";
import { describeRequest, readRefreshCookie, serverError, sessionPayload } from "@/server/auth/request";
import { clientIp, enforceRateLimit } from "@/server/auth/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Exchange the httpOnly refresh cookie for a fresh short-lived access token. The presented refresh
 * token is rotated on every call, so a captured cookie is only good until the next refresh.
 */
export async function POST(req: NextRequest) {
  try {
    // Token grinding is cheap to attempt, so cap it per IP before any cookie or database work.
    const ipLimited = await enforceRateLimit("refresh", [{ dimension: "ip", value: clientIp(req) }]);
    if (ipLimited) return ipLimited;

    const presented = readRefreshCookie(req);

    if (!presented) {
      const response = NextResponse.json({ success: false, message: "No active session.", code: "no_session" }, { status: 401 });
      return clearRefreshCookie(response);
    }

    const result = await rotateRefreshToken(presented, describeRequest(req));

    if (result.outcome === "race") {
      // Duplicate submit from a client that fired two refreshes at once. The cookie now holds the
      // replacement token, so a retry succeeds without touching the session again.
      return NextResponse.json(
        { success: false, message: "Refreshing session.", code: "refresh_retry" },
        { status: 409 },
      );
    }

    if (result.outcome === "invalid") {
      const response = NextResponse.json({ success: false, message: "Your session has expired.", code: "no_session" }, { status: 401 });
      return clearRefreshCookie(response);
    }

    if (result.outcome === "reused") {
      const response = NextResponse.json(
        { success: false, message: "Your session was ended for security reasons.", code: "token_reused" },
        { status: 401 },
      );
      return clearRefreshCookie(response);
    }

    if (result.outcome === "superseded") {
      // Another device signed in or refreshed first; only one session per account is live, so this
      // older one is retired without disturbing the new one.
      const response = NextResponse.json(
        { success: false, message: "Your account was signed in on another device. Please sign in again.", code: "session_superseded" },
        { status: 401 },
      );
      return clearRefreshCookie(response);
    }

    const user = await getSessionUserById(result.userId);

    if (!user) {
      const response = NextResponse.json({ success: false, message: "Account no longer exists.", code: "no_session" }, { status: 401 });
      return clearRefreshCookie(response);
    }

    const response = NextResponse.json(
      sessionPayload(user, signAccessToken({ userId: user.id, role: user.role }), ACCESS_TOKEN_MAX_AGE),
    );
    return setRefreshCookie(response, result.token);
  } catch (error) {
    return serverError(error);
  }
}