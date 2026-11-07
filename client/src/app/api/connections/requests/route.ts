import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findUserByMerchantCode } from "@/server/db/user.repository";
import {
  createConnectionRequest,
  listIncomingConnectionRequests,
  listOutgoingConnectionRequests,
} from "@/server/db/connection.repository";
import { createNotification } from "@/server/db/notification.repository";

export const dynamic = "force-dynamic";

/**
 * Every account can both receive requests (through its merchant code) and send them, so the panel
 * gets both directions regardless of the account's role. `from_user_id` is always the requester /
 * student side and `to_user_id` is always the merchant-code owner / developer side of that request.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const [incoming, outgoing] = await Promise.all([
      listIncomingConnectionRequests(user.id),
      listOutgoingConnectionRequests(user.id),
    ]);

    return NextResponse.json({ success: true, role: user.role, incoming, outgoing });
  } catch (error) {
    return serverError(error);
  }
}

/**
 * Sends a request as the student to the owner of the merchant code. The account's stored role does
 * not matter: the code owner becomes the developer side of this connection.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = await req.json().catch(() => ({}));
    const merchantCode = String(body?.merchantCode ?? "").trim();
    if (!merchantCode) {
      return NextResponse.json({ success: false, message: "Enter a merchant code." }, { status: 400 });
    }

    const target = await findUserByMerchantCode(merchantCode);
    if (!target) {
      return NextResponse.json(
        { success: false, message: "No account found with that merchant code." },
        { status: 404 },
      );
    }

    if (target.id === user.id) {
      return NextResponse.json({ success: false, message: "You cannot send a request to yourself." }, { status: 400 });
    }

    const result = await createConnectionRequest(user.id, target.id);
    if (!result) {
      return NextResponse.json({ success: false, message: "We couldn’t create that request. Please try again." }, { status: 400 });
    }

    if (result.created) {
      await createNotification({
        userId: target.id,
        title: "New connection request",
        message: `${user.name} wants to connect with you.`,
        source: "user",
      });
    }

    return NextResponse.json({
      success: true,
      created: result.created,
      request: { id: result.request.id, status: result.request.status },
    });
  } catch (error) {
    return serverError(error);
  }
}
