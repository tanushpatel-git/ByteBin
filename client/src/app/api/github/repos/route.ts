import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { hasInstallations, listUserRepositories } from "@/server/github/app";

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const repos = await listUserRepositories(user.id);
    return NextResponse.json({ success: true, connected: await hasInstallations(user.id), repos });
  } catch (error) {
    return serverError(error);
  }
}
