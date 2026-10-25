import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { loadRepositoryTree } from "@/server/github/app";

export async function GET(req: NextRequest, { params }: { params: Promise<{ repoId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const { repoId } = await params;
    const result = await loadRepositoryTree(user.id, repoId, req.nextUrl.searchParams.get("branch") || undefined);
    if (!result) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });
    return NextResponse.json({ success: true, repo: result.repo, files: result.files });
  } catch (error) { return serverError(error); }
}
