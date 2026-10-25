import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { createInstallState } from "@/server/github/app";

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const appName = process.env.GITHUB_APP_NAME;
    if (!appName) return NextResponse.json({ success: false, message: "GitHub App is not configured" }, { status: 503 });
    const state = createInstallState(user.id);
    const url = `https://github.com/apps/${encodeURIComponent(appName)}/installations/new?state=${encodeURIComponent(state)}`;
    return NextResponse.json({ success: true, url });
  } catch (error) {
    return serverError(error);
  }
}
