import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findMerchantProfileWithRequest } from "@/server/db/connection.repository";

export const dynamic = "force-dynamic";

/**
 * Resolves any merchant code to the account behind it so the requester can preview the profile
 * before sending anything. Roles do not gate the lookup: whoever owns the code can receive a
 * connection request. The profile and the existing request (if any) come back from one query so the
 * panel can render its state without a second round trip.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const merchantCode = (new URL(req.url).searchParams.get("merchantCode") ?? "").trim();
    if (!merchantCode) {
      return NextResponse.json({ success: false, message: "Enter a merchant code." }, { status: 400 });
    }

    const target = await findMerchantProfileWithRequest(user.id, merchantCode);
    if (!target) {
      return NextResponse.json(
        { success: false, message: "No account found with that merchant code." },
        { status: 404 },
      );
    }

    if (target.id === user.id) {
      return NextResponse.json({ success: false, message: "That is your own merchant code." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: target.id,
        name: target.name,
        role: target.role,
        merchantCode: target.merchantCode,
        avatarUrl: target.avatarUrl,
      },
      request: target.request,
    });
  } catch (error) {
    return serverError(error);
  }
}
