import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    await params;
    return NextResponse.json({ success: false, message: "AI repository edits are not configured yet" }, { status: 501 });
  } catch (error) {
    return serverError(error);
  }
}
