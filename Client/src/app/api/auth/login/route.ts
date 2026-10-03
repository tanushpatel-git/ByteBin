import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail } from "@/server/db/find-user-by-email";
import { toSessionUser } from "@/server/db/user.repository";
import { comparePassword, setRefreshCookie } from "@/server/auth/session";
import { startSession } from "@/server/auth/start-session";
import { serverError, sessionPayload } from "@/server/auth/request";

export async function POST(req: NextRequest) {
  try {
    const { email, password }: { email?: string; password?: string } = await req.json();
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