import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { deleteProjectsByUserAndName, findProjectByUserAndName, removeProjectSubRepo } from "@/server/db/project.repository";
import { invalidateLibraryCache } from "@/server/cache/library";
import { clearRagIndexMarker } from "@/server/cache/rag";

export const dynamic = "force-dynamic";

type DeleteRepoBody = {
  mainFileName?: string;
  subFileName?: string;
};

type GatewayResponse = { success?: boolean; message?: string };

/**
 * Deletes a repo. The Mongo side (the whole document, or one sub inside it) is removed by the file
 * service; a main repo delete also removes its Postgres project row so it drops out of the Library.
 * A sub repo has no project row of its own, so only the Mongo side is touched.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = (await req.json().catch(() => null)) as DeleteRepoBody | null;
    const mainFileName = body?.mainFileName?.trim();
    const subFileName = body?.subFileName?.trim() || undefined;

    if (!mainFileName) {
      return NextResponse.json({ success: false, message: "Main file name is required" }, { status: 400 });
    }

    // Resolved before the Postgres row goes away, so the cached file tree keyed by project id can be
    // dropped alongside it (a whole-repo delete would otherwise leave an orphan until its TTL).
    const project = await findProjectByUserAndName(user.id, mainFileName);

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/repo/deleteRepo`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
        body: JSON.stringify({ userId: user.id, mainFileName, subFileName }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "We couldn’t reach the repo service. Please try again." }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as GatewayResponse | null;

    if (!upstream.ok || !payload?.success) {
      return NextResponse.json(
        { success: false, message: payload?.message || "We couldn’t delete that repo. Please try again." },
        { status: upstream.status || 502 },
      );
    }

    // Mirror the removal in Postgres: a sub delete drops just that name from the main repo's row,
    // a main delete removes the row entirely. Mongo owns repo content, so this only follows it.
    if (subFileName) {
      await removeProjectSubRepo(user.id, mainFileName, subFileName);
    } else {
      await deleteProjectsByUserAndName(user.id, mainFileName);
    }

    // Drop the Library flags and this repo's cached file tree — both now describe deleted content.
    await invalidateLibraryCache(user.id, project?.id);
    if (project) await clearRagIndexMarker(user.id, project.id);

    return NextResponse.json({
      success: true,
      message: payload.message ?? (subFileName ? "Sub repo deleted successfully" : "Repo deleted successfully"),
    });
  } catch (error) {
    return serverError(error);
  }
}
