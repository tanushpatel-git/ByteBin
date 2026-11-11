import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import {
  appendProjectSubRepo,
  createProject,
  deleteProject,
  findProjectByUserAndName,
  setProjectRepoUrl,
} from "@/server/db/project.repository";
import { invalidateLibraryCache } from "@/server/cache/library";
export const dynamic = "force-dynamic";

type CreateRepoBody = {
  mainFileName?: string;
  main_description?: string;
  subFileName?: string;
  sub_description?: string;
};

type GatewayResponse = { success?: boolean; message?: string; url?: string; titleCode?: string };

/**
 * Links the two stores on repo creation. Postgres owns the account and mints the `projectId`; the
 * Mongo-backed file service creates the repo under that same projectId, and the code id it returns
 * (`Bytebin/<main>[/<sub>]`) is written back onto the project row. If the file service fails the
 * project is rolled back, so Postgres never keeps a project that has no repo behind it.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = (await req.json().catch(() => null)) as CreateRepoBody | null;
    const mainFileName = body?.mainFileName?.trim();
    const subFileName = body?.subFileName?.trim() || undefined;

    if (!mainFileName) {
      return NextResponse.json({ success: false, message: "Main file name is required" }, { status: 400 });
    }

    // A sub repo belongs to an existing main repo, so it reuses that project row instead of minting a
    // second one for the same name. Only a fresh main (or a sub whose main doesn't exist yet) creates.
    const existingProject = subFileName ? await findProjectByUserAndName(user.id, mainFileName) : null;
    const project = existingProject ?? (await createProject(user.id, mainFileName));
    const createdHere = !existingProject;

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/repo/createRepo`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
        body: JSON.stringify({
          userId: user.id,
          projectId: project.id,
          mainFileName,
          main_description: body?.main_description?.trim() || undefined,
          subFileName,
          sub_description: body?.sub_description?.trim() || undefined,
        }),
      });
    } catch {
      if (createdHere) await deleteProject(project.id);
      return NextResponse.json({ success: false, message: "We couldn’t reach the repo service. Please try again." }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as GatewayResponse | null;

    if (!upstream.ok || !payload?.success) {
      if (createdHere) await deleteProject(project.id);
      return NextResponse.json(
        { success: false, message: payload?.message || "We couldn’t create that repo. Please try again." },
        { status: upstream.status || 502 },
      );
    }

    // The row always describes the MAIN repo, so its code id is the main's (`Bytebin/<main>`). A
    // combined main+sub create (or a sub that minted the row) returns the SUB's code id, which must
    // never become the row's — synthesize the main's instead of storing the sub's or leaving it blank.
    if (createdHere) {
      const mainCodeId = `Bytebin/${mainFileName}`;

      if (subFileName) {
        await setProjectRepoUrl(project.id, mainCodeId, mainCodeId);
      } else if (payload.url || payload.titleCode) {
        await setProjectRepoUrl(project.id, payload.url ?? payload.titleCode ?? mainCodeId, payload.titleCode ?? payload.url ?? mainCodeId);
      }
    }

    // Mirror the sub into the main repo's row so Postgres reflects what the repo now contains.
    if (subFileName) {
      await appendProjectSubRepo(user.id, mainFileName, subFileName);
    }

    // The Library's cached has-code flags were derived before this repo/sub existed.
    await invalidateLibraryCache(user.id);

    return NextResponse.json({
      success: true,
      message: payload.message ?? "Repo created successfully",
      titleCode: payload.titleCode ?? payload.url,
      url: payload.url ?? payload.titleCode,
      projectId: project.id,
    });
  } catch (error) {
    return serverError(error);
  }
}
