import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { readRepositoryFile } from "@/server/github/app";

export async function GET(req: NextRequest, { params }: { params: Promise<{ repoId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const path = req.nextUrl.searchParams.get("path");
    if (!path || path.startsWith("/") || path.split("/").includes("..")) {
      return NextResponse.json({ success: false, message: "A valid repository path is required" }, { status: 400 });
    }
    const { repoId } = await params;
    const content = await readRepositoryFile(user.id, repoId, path, req.nextUrl.searchParams.get("branch") || undefined);
    if (content === null) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });
    return NextResponse.json({ success: true, content });
  } catch (error) { return serverError(error); }
}
