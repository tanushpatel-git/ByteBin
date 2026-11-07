import { NextRequest, NextResponse } from "next/server";
import { findUserById, toSessionUser, updateUserRole } from "@/server/db/user.repository";
import {
  readBearerToken,
  resolveAccessTokenUser,
  serverError,
  sessionPayload,
  unauthorized,
} from "@/server/auth/request";
import { clearRefreshCookie } from "@/server/auth/session";
import { cacheDelete } from "@/server/cache/redis";
import { AccountCleanupError, deleteAccount } from "@/server/account/delete-account";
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
 * Permanently delete the caller's account across every store: Mongo repos, Postgres rows (including
 * the llms-service embeddings that do not cascade), and the user's Redis keys. The Postgres row
 * delete cascades to `refresh_tokens`, so every device session dies with it.
 */
export async function DELETE(req: NextRequest) {
  try {
    const accessToken = readBearerToken(req);
    const user = accessToken ? await resolveAccessTokenUser(req) : null;

    if (!user || !accessToken) return unauthorized();

    const current = await findUserById(user.id);

    let deletedId: string | null;
    try {
      deletedId = await deleteAccount(user.id, user.email, accessToken);
    } catch (error) {
      // The account is still intact; ask the user to retry rather than leave orphaned data.
      if (error instanceof AccountCleanupError) {
        return NextResponse.json({ success: false, message: error.message }, { status: 502 });
      }
      throw error;
    }

    if (!deletedId) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    if (current?.avatar_file_id) {
      await deleteImage(current.avatar_file_id).catch((error) => {
        console.error("Could not delete the account avatar from ImageKit", error);
      });
    }

    const response = NextResponse.json({ success: true });
    return clearRefreshCookie(response);
  } catch (error) {
    return serverError(error);
  }
}
