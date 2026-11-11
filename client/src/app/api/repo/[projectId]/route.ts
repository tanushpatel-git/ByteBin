import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser, findProjectByIdForViewer } from "@/server/db/project.repository";
import { getCachedRepoCode, setCachedRepoCode } from "@/server/cache/library";

export const dynamic = "force-dynamic";

/** One repo's assembled tree as the viewer receives it — the shape stored in the Redis cache. */
type RepoCodePayload = {
  id: string;
  name: string;
  codeId: string;
  files: Record<string, string> | null;
  commitMessage?: string | null;
  prDescription?: string | null;
  subFiles: {
    name: string;
    codeId: string;
    files: Record<string, string> | null;
    commitMessage?: string | null;
    prDescription?: string | null;
  }[];
};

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
 * Postgres row is looked up by `projectId` **and** the signed-in user, and only then is the cache or
 * Mongo asked for the document — so a cache hit can never leak another account's code. The returned
 * tree keeps the main repo and each sub repo with their files, so the viewer can show the whole repo
 * without a second request. Re-opening a repo within the cache TTL skips the Mongo read entirely.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const { projectId } = await params;

    const project = await findProjectByIdForViewer(user.id, projectId);
    if (!project) {
      return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });
    }

    // `?fresh=1` skips the cache — the viewer's Reload button sends it, so a raw CLI push (which
    // cannot invalidate this key) is always visible on demand.
    const fresh = req.nextUrl.searchParams.get("fresh") === "1";

    if (!fresh) {
      const cached = await getCachedRepoCode<RepoCodePayload>(user.id, projectId);
      if (cached) {
        return NextResponse.json({ success: true, repo: cached });
      }
    }

    let payload: MongoRepoPayload = null;

    try {
      const response = await fetch(`${serverEnv.BACKEND_URL}/api/repo/getRepoByProjectId/${projectId}`, {
        cache: "no-store",
        headers: { "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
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

    const repo: RepoCodePayload = {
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
    };

    await setCachedRepoCode(user.id, projectId, repo);

    return NextResponse.json({ success: true, repo });
  } catch (error) {
    return serverError(error);
  }
}
