import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findConnectionRequestById, respondToConnectionRequest } from "@/server/db/connection.repository";
import { createNotification } from "@/server/db/notification.repository";

export const dynamic = "force-dynamic";

/**
 * The merchant-code owner accepting or rejecting one request sent to them. Ownership of the code is
 * checked through `to_user_id`, not the account's stored role.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const status = body?.action === "accept" ? "accepted" : body?.action === "reject" ? "rejected" : null;

    if (!status) {
      return NextResponse.json(
        { success: false, message: "Choose either accept or reject." },
        { status: 400 },
      );
    }

    const request = await findConnectionRequestById(id);
    if (!request) {
      return NextResponse.json({ success: false, message: "That request no longer exists." }, { status: 404 });
    }

    if (request.to_user_id !== user.id) {
      return NextResponse.json(
        { success: false, message: "You can only respond to requests sent to you." },
        { status: 403 },
      );
    }

    if (request.status !== "pending") {
      return NextResponse.json(
        { success: false, message: "This request has already been handled." },
        { status: 409 },
      );
    }

    const updated = await respondToConnectionRequest(id, user.id, status);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: "This request has already been handled." },
        { status: 409 },
      );
    }

    await createNotification({
      userId: updated.from_user_id,
      title: status === "accepted" ? "Connection request accepted" : "Connection request declined",
      message:
        status === "accepted"
          ? `${user.name} accepted your connection request.`
          : `${user.name} declined your connection request.`,
      source: "user",
    });

    return NextResponse.json({
      success: true,
      request: { id: updated.id, status: updated.status },
    });
  } catch (error) {
    return serverError(error);
  }
}
