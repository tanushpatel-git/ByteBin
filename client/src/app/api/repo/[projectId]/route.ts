import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";

export const dynamic = "force-dynamic";

type MongoSubFile = {
  name?: string;
  sub_url?: string;
  files?: Record<string, string> | null;
  commitMessage?: string | null;
  prDescription?: string | null;
};

type MongoRepo = {
  main_url?: string;
  files?: Record<string, string> | null;
  commitMessage?: string | null;
  prDescription?: string | null;
  collections_files?: MongoSubFile[];
};

type MongoRepoPayload = { success?: boolean; data?: MongoRepo } | null;

/**
 * The full code for one repo, for the code viewer. The caller may only read their own repo: the
 * Postgres row is looked up by `projectId` **and** the signed-in user, and only then is Mongo asked
 * for the document. The returned tree keeps the main repo and each sub repo with their files, so the
 * viewer can show the whole repo without a second request.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { projectId } = await params;

    const project = await findProjectByIdForUser(user.id, projectId);
    if (!project) {
      return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });
    }

    let payload: MongoRepoPayload = null;

    try {
      const response = await fetch(`${serverEnv.BACKEND_URL}/api/repo/getRepoByProjectId/${projectId}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });
      }

      payload = (await response.json().catch(() => null)) as MongoRepoPayload;
    } catch {
      return NextResponse.json({ success: false, message: "Could not load repo code" }, { status: 502 });
    }

    if (!payload?.data) {
      return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });
    }

    const doc = payload.data;
    const codeId = project.title_code || `Bytebin/${project.name}`;

    return NextResponse.json({
      success: true,
      repo: {
        id: project.id,
        name: project.name,
        codeId,
        files: doc.files ?? null,
        commitMessage: doc.commitMessage ?? null,
        prDescription: doc.prDescription ?? null,
        subFiles: (doc.collections_files ?? []).map((sub) => {
          const name = sub.sub_url ?? sub.name ?? "";
          return {
            name,
            codeId: `${codeId}/${name}`,
            files: sub.files ?? null,
            commitMessage: sub.commitMessage ?? null,
            prDescription: sub.prDescription ?? null,
          };
        }),
      },
    });
  } catch (error) {
    return serverError(error);
  }
}
