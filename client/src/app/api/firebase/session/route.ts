import { NextRequest, NextResponse } from "next/server";
import { attachFirebaseIdentity, createUser, findUserByEmail, toSessionUser } from "@/server/db/user.repository";
import { clearRefreshCookie, setRefreshCookie } from "@/server/auth/session";
import { startSession } from "@/server/auth/start-session";
import { readRefreshCookie, sessionPayload } from "@/server/auth/request";
import { clientIp, enforceRateLimit } from "@/server/auth/rate-limit";
import { queueWelcomeEmail } from "@/server/email";
import { verifyFirebaseIdToken } from "@/lib/firebase/verify";
import { AUTH_ROLES, AuthRole } from "@/features/auth/lib/validation";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    // Screen the IP before the token verification and any account lookup.
    const ipLimited = await enforceRateLimit("firebase", [{ dimension: "ip", value: clientIp(req) }]);
    if (ipLimited) return ipLimited;

    const { idToken, role }: { idToken?: string; role?: string } = await req.json();
    const existingRefresh = readRefreshCookie(req);
    if (existingRefresh) {
      const response = NextResponse.json(
        { success: false, message: "You are already signed in. Sign out first to switch accounts." },
        { status: 409 },
      );
      return clearRefreshCookie(response);
    }

    if (!idToken) return NextResponse.json({ success: false, message: "Missing Firebase ID token." }, { status: 400 });

    const requestedRole = AUTH_ROLES.includes(role as AuthRole) ? (role as AuthRole) : undefined;
    const profile = await verifyFirebaseIdToken(idToken);

    const existing = await findUserByEmail(profile.email);
    let user = existing;

    if (existing) {
      user = await attachFirebaseIdentity(existing.id, {
        firebaseUid: profile.uid,
        authProvider: profile.provider,
        ...(requestedRole ? { role: requestedRole } : {}),
      });
    } else {
      user = await createUser({
        name: profile.name,
        email: profile.email,
        merchantCode: nanoid(10),
        firebaseUid: profile.uid,
        authProvider: profile.provider,
        ...(requestedRole ? { role: requestedRole } : {}),
      });
    }

    if (!user) return NextResponse.json({ success: false, message: "We couldn’t create your account." }, { status: 500 });

    if (!existing) {
      queueWelcomeEmail({ userId: user.id, to: user.email, name: user.name });
    }

    const session = await startSession(toSessionUser(user), req);

    const response = NextResponse.json(sessionPayload(session.user, session.accessToken, session.expiresIn));
    return setRefreshCookie(response, session.refreshToken);
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "We couldn’t verify that sign-in. Please try again." }, { status: 401 });
  }
}
