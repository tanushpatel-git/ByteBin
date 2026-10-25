import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { disconnectUserInstallations } from "@/server/github/app";

export async function DELETE(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    await disconnectUserInstallations(user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
