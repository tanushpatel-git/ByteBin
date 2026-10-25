import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    return NextResponse.json({ success: false, message: "Use the GitHub repository browser endpoint" }, { status: 410 });
  } catch (error) {
    return serverError(error);
  }
}
