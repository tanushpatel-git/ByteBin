import { NextRequest, NextResponse } from "next/server";
import { findUserById } from "@/server/db/user.repository";
import {
  readBearerToken,
  resolveAccessTokenUser,
  serverError,
  unauthorized,
} from "@/server/auth/request";
import { clearRefreshCookie } from "@/server/auth/session";
import { AccountCleanupError, deleteAccount } from "@/server/account/delete-account";
import { deleteImage } from "@/server/imagekit/client";

export const dynamic = "force-dynamic";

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
