import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import {
  findConnectionRequestById,
  respondToConnectionRequest,
  revokeConnectionRequest,
} from "@/server/db/connection.repository";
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

    const updated = await respondToConnectionRequest(id, user.id, status);
    if (!updated) {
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

/**
 * The merchant-code owner breaking an already-accepted connection. Deleting the row is the break:
 * it removes the viewer from Seeking Management and revokes repo visibility in one step, and the
 * requester can send a fresh request later.
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { id } = await params;
    const removed = await revokeConnectionRequest(id, user.id);

    if (!removed) {
      const request = await findConnectionRequestById(id);
      if (!request) {
        return NextResponse.json({ success: false, message: "That connection no longer exists." }, { status: 404 });
      }

      if (request.to_user_id !== user.id) {
        return NextResponse.json(
          { success: false, message: "You can only disconnect connections to your merchant code." },
          { status: 403 },
        );
      }

      return NextResponse.json(
        { success: false, message: "Only an accepted connection can be disconnected." },
        { status: 409 },
      );
    }

    await createNotification({
      userId: removed.from_user_id,
      title: "Connection ended",
      message: `${user.name} ended your connection.`,
      source: "user",
    });

    return NextResponse.json({ success: true, request: { id: removed.id } });
  } catch (error) {
    return serverError(error);
  }
}
