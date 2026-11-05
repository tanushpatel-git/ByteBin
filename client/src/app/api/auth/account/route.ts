import { NextRequest, NextResponse } from "next/server";
import { deleteUser, findUserById, toSessionUser, updateUserRole } from "@/server/db/user.repository";
import { resolveAccessTokenUser, serverError, sessionPayload, unauthorized } from "@/server/auth/request";
import { clearRefreshCookie } from "@/server/auth/session";
import { cacheDelete } from "@/server/cache/redis";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { deleteImage } from "@/server/imagekit/client";
import { AUTH_ROLES, type AuthRole } from "@/features/auth/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Updates the caller's role. The access token is re-signed with the new role because downstream
 * services read `decoded.role` from the JWT; without a fresh token they would keep seeing the
 * previous role for the next 15 minutes.
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const { role }: { role?: string } = await req.json().catch(() => ({}));

    if (!AUTH_ROLES.includes(role as AuthRole)) {
      return NextResponse.json({ success: false, message: "Choose a valid role." }, { status: 400 });
    }

    const updated = await updateUserRole(user.id, role as AuthRole);

    if (!updated) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    await cacheDelete(`user:${user.id}`);

    const sessionUser = toSessionUser(updated);
    return NextResponse.json(
      sessionPayload(sessionUser, signAccessToken({ userId: sessionUser.id, role: sessionUser.role }), ACCESS_TOKEN_MAX_AGE),
    );
  } catch (error) {
    return serverError(error);
  }
}

/**
 * Permanently delete the caller's account. The row delete cascades to `refresh_tokens`, so every
 * device session dies with it, and the Redis projection is dropped so the bearer token stops
 * resolving on the very next request instead of serving a stale user for the cache TTL.
 */
export async function DELETE(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const current = await findUserById(user.id);
    const deletedId = await deleteUser(user.id);

    if (!deletedId) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    if (current?.avatar_file_id) {
      await deleteImage(current.avatar_file_id).catch((error) => {
        console.error("Could not delete the account avatar from ImageKit", error);
      });
    }

    await cacheDelete(`user:${user.id}`);

    const response = NextResponse.json({ success: true });
    return clearRefreshCookie(response);
  } catch (error) {
    return serverError(error);
  }
}
