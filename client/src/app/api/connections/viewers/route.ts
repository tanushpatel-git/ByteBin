import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listAcceptedViewers } from "@/server/db/connection.repository";

export const dynamic = "force-dynamic";

/**
 * The accounts that accepted connections to the signed-in owner. Seeking Management searches this
 * list to pick a viewer whose per-repo access the owner wants to change.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const viewers = await listAcceptedViewers(user.id);

    return NextResponse.json({ success: true, viewers });
  } catch (error) {
    return serverError(error);
  }
}
