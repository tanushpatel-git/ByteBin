import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findUserByMerchantCode } from "@/server/db/user.repository";
import { findConnectionRequestBetween } from "@/server/db/connection.repository";

export const dynamic = "force-dynamic";

/**
 * Resolves any merchant code to the account behind it so the requester can preview the profile
 * before sending anything. Roles do not gate the lookup: whoever owns the code can receive a
 * connection request. The existing request (if any) rides along so the panel can render its state
 * without a second round trip.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const merchantCode = (new URL(req.url).searchParams.get("merchantCode") ?? "").trim();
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
      return NextResponse.json({ success: false, message: "That is your own merchant code." }, { status: 400 });
    }

    const request = await findConnectionRequestBetween(user.id, target.id);

    return NextResponse.json({
      success: true,
      profile: {
        id: target.id,
        name: target.name,
        role: target.role,
        merchantCode: target.merchant_code,
        avatarUrl: target.avatar_url,
      },
      request: request ? { id: request.id, status: request.status } : null,
    });
  } catch (error) {
    return serverError(error);
  }
}
