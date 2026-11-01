import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listRepositoryCommits } from "@/server/github/app";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

export async function GET(req: NextRequest, { params }: { params: Promise<{ repoId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { repoId } = await params;
    const requested = Number.parseInt(req.nextUrl.searchParams.get("limit") || "", 10);
    const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), MAX_LIMIT) : DEFAULT_LIMIT;
    const branch = req.nextUrl.searchParams.get("branch") || undefined;

    const result = await listRepositoryCommits(user.id, repoId, { branch, perPage: limit, maxPages: 1 });
    if (!result) return NextResponse.json({ success: false, message: "Repository not found" }, { status: 404 });

    return NextResponse.json({
      success: true,
      repo: result.repo,
      branch: result.branch,
      commits: result.commits,
    });
  } catch (error) {
    return serverError(error);
  }
}
