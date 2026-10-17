import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listProjectsForUser } from "@/server/db/project.repository";

export const dynamic = "force-dynamic";

const MONGO_PAGE_SIZE = 100;
const MONGO_MAX_PAGES = 20;

type MongoSubLite = {
  sub_url?: string;
  name?: string;
  files?: Record<string, string> | null;
};

type MongoRepoLite = {
  main_url?: string;
  files?: Record<string, string> | null;
  collections_files?: MongoSubLite[];
};

type MongoLiteResult = {
  byMainUrl: Map<string, MongoRepoLite>;
  ok: boolean;
  complete: boolean;
};

type MongoListLite = { data?: MongoRepoLite[]; pagination?: { hasNextPage?: boolean } } | null;

async function fetchMongoLite(userId: string): Promise<MongoLiteResult> {
  const byMainUrl = new Map<string, MongoRepoLite>();

  for (let page = 1; page <= MONGO_MAX_PAGES; page++) {
    let payload: MongoListLite = null;

    try {
      const response = await fetch(
        `${serverEnv.BACKEND_URL}/api/repo/getAllRepos/${userId}?page=${page}&limit=${MONGO_PAGE_SIZE}`,
        { cache: "no-store" },
      );
      if (!response.ok) return { byMainUrl, ok: false, complete: false };
      payload = (await response.json().catch(() => null)) as MongoListLite;
    } catch {
      return { byMainUrl, ok: false, complete: false };
    }

    if (!payload) return { byMainUrl, ok: false, complete: false };

    for (const repo of payload.data ?? []) {
      if (repo.main_url) byMainUrl.set(repo.main_url, repo);
    }

    if (!payload.pagination?.hasNextPage) return { byMainUrl, ok: true, complete: true };
  }

  return { byMainUrl, ok: true, complete: false };
}

function hasCode(obj: Record<string, string> | null | undefined): boolean {
  if (!obj) return false;
  return Object.keys(obj).length > 0;
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const [projects, mongo] = await Promise.all([listProjectsForUser(user.id), fetchMongoLite(user.id)]);

    const mongoTrusted = mongo.ok && mongo.complete;

    const repos = projects.map((project) => {
      const codeId = project.titleCode || `Bytebin/${project.name}`;
      const doc = mongoTrusted ? mongo.byMainUrl.get(project.name) : undefined;

      const subNames = project.subRepo ?? [];

      return {
        id: project.id,
        name: project.name,
        codeId,
        repoUrl: project.repoUrl || codeId,
        hasCode: doc ? hasCode(doc.files) : false,
        subFiles: subNames.map((name) => {
          const subDoc = doc?.collections_files?.find((s) => (s.sub_url ?? s.name) === name);
          return {
            id: `${project.id}:${name}`,
            name,
            path: name,
            description: "",
            codeId: `${codeId}/${name}`,
            hasCode: subDoc ? hasCode(subDoc.files) : false,
          };
        }),
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.createdAt.toISOString(),
      };
    });

    return NextResponse.json({ success: true, repoCount: repos.length, repos });
  } catch (error) {
    return serverError(error);
  }
}
