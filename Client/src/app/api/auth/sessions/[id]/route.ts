import { NextRequest, NextResponse } from "next/server";
import { revokeSession } from "@/server/auth/refresh-tokens";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/** Revoke a single device session. Scoped to the caller, so nobody can end another user's sessions. */
export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const { id } = await context.params;
    const revoked = await revokeSession(user.id, id);

    if (!revoked) {
      return NextResponse.json({ success: false, message: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}