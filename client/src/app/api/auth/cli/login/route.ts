import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, toSessionUser } from "@/server/db/user.repository";
import { comparePassword } from "@/server/auth/session";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { issueCliToken } from "@/server/auth/cli-tokens";
import { describeRequest, serverError, sessionPayload } from "@/server/auth/request";
import { clientIp, enforceRateLimit } from "@/server/auth/rate-limit";

/**
 * `byte login`: email + password in, a short-lived access token plus the long-lived CLI token out.
 *
 * Deliberately not `/api/auth/login`. That route sets an httpOnly refresh cookie and retires every
 * other session for the account ("one live session per account") — which is precisely how the CLI
 * kept getting logged out whenever the dashboard signed in on another device. This route sets no
 * cookie, supersedes nothing, and hands back a non-rotating `cliToken` that lives only in
 * `~/.bytebin/credentials.json`. Rate limits are shared with the web login so a separate path can
 * never become the soft spot in credential-stuffing protection.
 */
export async function POST(req: NextRequest) {
  try {
    // Screen the IP before parsing the body: brute-force traffic should cost nothing downstream.
    const ipLimited = await enforceRateLimit("login", [{ dimension: "ip", value: clientIp(req) }]);
    if (ipLimited) return ipLimited;

    const { email, password }: { email?: string; password?: string } = await req.json();

    const normalizedEmail = email?.trim().toLowerCase() ?? "";

    if (!normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 400 });
    }

    // Screen the account before the lookup and bcrypt, so credential stuffing on one address is
    // capped no matter how many IPs it is spread across.
    const emailLimited = await enforceRateLimit("login", [{ dimension: "email", value: normalizedEmail }]);
    if (emailLimited) return emailLimited;

    const user = await findUserByEmail(normalizedEmail);

    if (!user?.password || !(await comparePassword(password, user.password))) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    const sessionUser = toSessionUser(user);
    const cli = await issueCliToken(sessionUser.id, describeRequest(req));

    return NextResponse.json({
      ...sessionPayload(sessionUser, signAccessToken({ userId: sessionUser.id, role: sessionUser.role }), ACCESS_TOKEN_MAX_AGE),
      cliToken: cli.token,
      cliExpiresAt: cli.expiresAt.toISOString(),
    });
  } catch (error) {
    return serverError(error);
  }
}
