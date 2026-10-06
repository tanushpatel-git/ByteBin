import { NextRequest, NextResponse } from "next/server";
import { createUser, findUserByEmail, toSessionUser } from "@/server/db/user.repository";
import { hashPassword, setRefreshCookie } from "@/server/auth/session";
import { startSession } from "@/server/auth/start-session";
import { serverError, sessionPayload } from "@/server/auth/request";
import { emailMayBeRegistered } from "@/server/auth/email-bloom";
import { AUTH_ROLES, AuthRole } from "@/features/auth/lib/validation";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role }: { name?: string; email?: string; password?: string; role?: string } =
      await req.json();

    const trimmedName = name?.trim() ?? "";
    const normalizedEmail = email?.trim().toLowerCase() ?? "";
    const requestedRole = AUTH_ROLES.includes(role as AuthRole) ? (role as AuthRole) : undefined;

    if (!trimmedName || !normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Name, email and password are required." }, { status: 400 });
    }

    // The bloom filter answers "this email has never been registered" without touching Postgres;
    // only a maybe (or a missing Redis) falls back to the real lookup. Both rejections land before
    // password hashing, so a duplicate sign-up never pays the bcrypt cost.
    if (await emailMayBeRegistered(normalizedEmail)) {
      const existing = await findUserByEmail(normalizedEmail);
      if (existing) {
        return NextResponse.json(
          { success: false, message: "An account with that email already exists." },
          { status: 409 },
        );
      }
    }

    const hashedPassword = await hashPassword(password);

    // The unique index on `email` settles the race, so a duplicate sign-up returns null here even
    // when two requests pass the lookup above at the same moment.
    const user = await createUser({
      name: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      merchantCode: nanoid(10),
      ...(requestedRole ? { role: requestedRole } : {}),
    });

    if (!user) {
      return NextResponse.json({ success: false, message: "An account with that email already exists." }, { status: 409 });
    }

    const session = await startSession(toSessionUser(user), req);

    const response = NextResponse.json(sessionPayload(session.user, session.accessToken, session.expiresIn));
    return setRefreshCookie(response, session.refreshToken);
  } catch (error) {
    return serverError(error);
  }
}