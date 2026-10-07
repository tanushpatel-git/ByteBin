import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, toSessionUser } from "@/server/db/user.repository";
import { clearRefreshCookie, comparePassword, setRefreshCookie } from "@/server/auth/session";
import { startSession } from "@/server/auth/start-session";
import { readRefreshCookie, serverError, sessionPayload } from "@/server/auth/request";

export async function POST(req: NextRequest) {
  try {
    const { email, password }: { email?: string; password?: string } = await req.json();
    const refreshToken = readRefreshCookie(req);
    if (refreshToken) {
      const response = NextResponse.json(
        { success: false, message: "You are already signed in. Sign out first to switch accounts." },
        { status: 409 },
      );
      return clearRefreshCookie(response);
    }

    const normalizedEmail = email?.trim().toLowerCase() ?? "";

    if (!normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 400 });
    }

    const user = await findUserByEmail(normalizedEmail);

    if (!user?.password || !(await comparePassword(password, user.password))) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    const session = await startSession(toSessionUser(user), req);

    const response = NextResponse.json(sessionPayload(session.user, session.accessToken, session.expiresIn));
    return setRefreshCookie(response, session.refreshToken);
  } catch (error) {
    return serverError(error);
  }
}