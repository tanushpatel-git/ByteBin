import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { markNotificationRead } from "@/server/db/notification.repository";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const { id } = await params;
    const ok = await markNotificationRead(id, user.id);
    if (!ok) return NextResponse.json({ success: false, message: "not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
