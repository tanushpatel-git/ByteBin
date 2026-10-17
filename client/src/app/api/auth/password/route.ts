import { NextRequest, NextResponse } from "next/server";
import { findUserById, toSessionUser, updateUserPassword } from "@/server/db/user.repository";
import { resolveAccessTokenUser, serverError, sessionPayload, unauthorized } from "@/server/auth/request";
import { comparePassword, hashPassword } from "@/server/auth/session";
import { cacheDelete } from "@/server/cache/redis";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { AUTH_PATTERNS } from "@/features/auth/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Sets or changes the caller's password.
 *
 * Accounts created through Google/GitHub have no password (the column defaults to `''`), so they
 * may set one without proving a current password — the bearer access token already proves who they
 * are. Once a password exists, changing it requires the current one so a borrowed session cannot
 * lock the real owner out.
 */
export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = await resolveAccessTokenUser(req);

    if (!sessionUser) return unauthorized();

    const { currentPassword, newPassword }: { currentPassword?: string; newPassword?: string } = await req
      .json()
      .catch(() => ({}));

    if (!newPassword || !AUTH_PATTERNS.password.test(newPassword)) {
      return NextResponse.json(
        { success: false, message: "Use at least 8 characters with at least one letter and one number." },
        { status: 400 },
      );
    }

    // The password hash is never part of the session projection, so read the row for it.
    const user = await findUserById(sessionUser.id);

    if (!user) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    if (user.password) {
      if (!currentPassword || !(await comparePassword(currentPassword, user.password))) {
        return NextResponse.json({ success: false, message: "Your current password is incorrect." }, { status: 400 });
      }

      if (currentPassword === newPassword) {
        return NextResponse.json(
          { success: false, message: "Choose a new password that differs from your current one." },
          { status: 400 },
        );
      }
    }

    const updated = await updateUserPassword(user.id, await hashPassword(newPassword));

    if (!updated) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    // Drop the cached projection so the new `hasPassword` value is served on the next request.
    await cacheDelete(`user:${user.id}`);

    const sessionUserAfter = toSessionUser(updated);
    return NextResponse.json(
      sessionPayload(sessionUserAfter, signAccessToken({ userId: sessionUserAfter.id, role: sessionUserAfter.role }), ACCESS_TOKEN_MAX_AGE),
    );
  } catch (error) {
    return serverError(error);
  }
}
