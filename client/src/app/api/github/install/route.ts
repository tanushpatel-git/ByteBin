import { NextRequest, NextResponse } from "next/server";
import { saveInstallation, verifyInstallState } from "@/server/github/app";

export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const installationId = params.get("installation_id");
    const userId = verifyInstallState(params.get("state"));
    const destination = new URL("/dashboard/git", req.url);
    if (!installationId || !userId || params.get("setup_action") === "request") {
      destination.searchParams.set("github", params.get("setup_action") === "request" ? "approval-requested" : "setup-incomplete");
      return NextResponse.redirect(destination);
    }
    await saveInstallation(userId, installationId);
    destination.searchParams.set("github", "connected");
    return NextResponse.redirect(destination);
  } catch (error) {
    console.error("GitHub installation callback failed", error);
    const destination = new URL("/dashboard/git", req.url);
    destination.searchParams.set("github", "callback-error");
    return NextResponse.redirect(destination);
  }
}
