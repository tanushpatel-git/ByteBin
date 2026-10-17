import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listProjectsForUser } from "@/server/db/project.repository";

export const dynamic = "force-dynamic";

/** The signed-in user's Library: every repo they own, newest first. */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const projects = await listProjectsForUser(user.id);
    const repos = projects.map((project) => ({
      id: project.id,
      name: project.name,
      repoUrl: project.repoUrl,
      createdAt: project.createdAt.toISOString(),
    }));

    return NextResponse.json({ success: true, repoCount: repos.length, repos });
  } catch (error) {
    return serverError(error);
  }
}
