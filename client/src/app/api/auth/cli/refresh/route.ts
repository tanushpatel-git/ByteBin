import { NextRequest, NextResponse } from "next/server";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { touchCliToken } from "@/server/auth/cli-tokens";
import { getSessionUserById } from "@/server/auth/get-session-user";
import { readBearerToken, serverError, sessionPayload } from "@/server/auth/request";
import { clientIp, enforceRateLimit } from "@/server/auth/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Exchange the long-lived CLI token for a fresh 15-minute access token. The token itself never
 * changes: each successful call slides its expiry seven days forward, so `~/.bytebin/credentials.json`
 * keeps one stable secret for as long as the CLI stays in use, and an untouched one lapses on its own.
 *
 * Rotation is skipped on purpose — it is what kept logging the CLI out (a missed or raced Set-Cookie
 * left the stored copy dead and reuse-detection finished the account) — and a client that refreshes
 * a handful of times an hour does not gain meaningful theft protection from single-use semantics.
 * The short-lived JWT it receives here is still what proves identity to the API gateway, so
 * llms-service and the gateway need no changes.
 */
export async function POST(req: NextRequest) {
  try {
    // Token grinding is cheap to attempt, so cap it per IP before any database work.
    const ipLimited = await enforceRateLimit("refresh", [{ dimension: "ip", value: clientIp(req) }]);
    if (ipLimited) return ipLimited;

    const presented = readBearerToken(req);

    if (!presented) {
      return NextResponse.json({ success: false, message: "No active session.", code: "no_session" }, { status: 401 });
    }

    // Validate and slide in a single UPDATE: an unknown, revoked, or expired token matches no row.
    const used = await touchCliToken(presented);

    if (!used) {
      return NextResponse.json({ success: false, message: "Your session has expired.", code: "no_session" }, { status: 401 });
    }

    const user = await getSessionUserById(used.userId);

    if (!user) {
      return NextResponse.json({ success: false, message: "Account no longer exists.", code: "no_session" }, { status: 401 });
    }

    return NextResponse.json({
      ...sessionPayload(user, signAccessToken({ userId: user.id, role: user.role }), ACCESS_TOKEN_MAX_AGE),
      cliExpiresAt: used.expiresAt.toISOString(),
    });
  } catch (error) {
    return serverError(error);
  }
}
