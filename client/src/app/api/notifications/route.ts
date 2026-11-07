import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { createNotification, listNotifications, markAllNotificationsRead } from "@/server/db/notification.repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const notifications = await listNotifications(user.id);
    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const body = await req.json().catch(() => ({}));
    const title = String(body?.title ?? "").trim();
    const message = String(body?.message ?? "").trim();
    const source = body?.source === "user" ? "user" : "bytebin";
    const targetUserId = body?.userId ? String(body.userId) : user.id;
    // Only allow notifying yourself for now; system-generated rows use the same endpoint.
    if (targetUserId !== user.id) return unauthorized();
    if (!title || !message) return NextResponse.json({ success: false, message: "title and message required" }, { status: 400 });
    const notification = await createNotification({ userId: targetUserId, title, message, source });
    return NextResponse.json({ success: true, notification });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const body = await req.json().catch(() => ({}));
    if (body?.all) {
      await markAllNotificationsRead(user.id);
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ success: false, message: "use PATCH /api/notifications/[id]" }, { status: 400 });
  } catch (error) {
    return serverError(error);
  }
}
