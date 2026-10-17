import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { createProject, deleteProject, setProjectRepoUrl } from "@/server/db/project.repository";
export const dynamic = "force-dynamic";

type CreateRepoBody = {
  mainFileName?: string;
  main_description?: string;
  subFileName?: string;
  sub_description?: string;
};

type GatewayResponse = { success?: boolean; message?: string; url?: string };

/**
 * Links the two stores on repo creation. Postgres owns the account and mints the `projectId`; the
 * Mongo-backed file service creates the repo under that same projectId, and its URL is written back
 * onto the project row. If the file service fails the project is rolled back, so Postgres never keeps
 * a project that has no repo behind it.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = (await req.json().catch(() => null)) as CreateRepoBody | null;
    const mainFileName = body?.mainFileName?.trim();

    if (!mainFileName) {
      return NextResponse.json({ success: false, message: "Main file name is required" }, { status: 400 });
    }

    const project = await createProject(user.id, mainFileName);

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/repo/createRepo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          projectId: project.id,
          mainFileName,
          main_description: body?.main_description?.trim() || undefined,
          subFileName: body?.subFileName?.trim() || undefined,
          sub_description: body?.sub_description?.trim() || undefined,
        }),
      });
    } catch {
      await deleteProject(project.id);
      return NextResponse.json(
        { success: false, message: "We couldn’t reach the repo service. Please try again." },
        { status: 502 },
      );
    }

    const payload = (await upstream.json().catch(() => null)) as GatewayResponse | null;

    if (!upstream.ok || !payload?.success) {
      await deleteProject(project.id);
      return NextResponse.json(
        { success: false, message: payload?.message || "We couldn’t create that repo. Please try again." },
        { status: upstream.status || 502 },
      );
    }

    if (payload.url) await setProjectRepoUrl(project.id, payload.url);

    return NextResponse.json({
      success: true,
      message: payload.message ?? "Repo created successfully",
      url: payload.url,
      projectId: project.id,
    });
  } catch (error) {
    return serverError(error);
  }
}
