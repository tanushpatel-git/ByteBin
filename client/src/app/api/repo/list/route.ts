import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { listLibraryProjectsForUser } from "@/server/db/project.repository";
import { getCachedLibraryFlags, setCachedLibraryFlags, type LibraryCodeFlags } from "@/server/cache/library";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const MONGO_PAGE_SIZE = 50;
const MONGO_MAX_PAGES = 10;
const MONGO_CONCURRENCY = 3;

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

type MongoListLite = { data?: MongoRepoLite[]; pagination?: { hasNextPage?: boolean; totalPages?: number } } | null;

async function fetchMongoLite(userId: string): Promise<MongoLiteResult> {
  const byMainUrl = new Map<string, MongoRepoLite>();

  // Fetch first page to discover pagination; then fetch remaining pages with bounded concurrency.
  let firstPayload: MongoListLite = null;

  try {
    const response = await fetch(`${serverEnv.BACKEND_URL}/api/repo/getAllRepos/${userId}?page=1&limit=${MONGO_PAGE_SIZE}`, {
      cache: "no-store",
      headers: { "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
    });
    if (!response.ok) return { byMainUrl, ok: false, complete: false };
    firstPayload = (await response.json().catch(() => null)) as MongoListLite;
  } catch {
    return { byMainUrl, ok: false, complete: false };
  }

  if (!firstPayload) return { byMainUrl, ok: false, complete: false };

  for (const repo of firstPayload.data ?? []) {
    if (repo.main_url) byMainUrl.set(repo.main_url, repo);
  }

  const totalPages = firstPayload.pagination?.totalPages ?? 1;
  const hasNext = Boolean(firstPayload.pagination?.hasNextPage);
  if (!hasNext) return { byMainUrl, ok: true, complete: true };

  const pagesToFetch: number[] = [];
  const upperBound = Math.min(totalPages, MONGO_MAX_PAGES);
  for (let page = 2; page <= upperBound; page++) {
    pagesToFetch.push(page);
  }

  let i = 0;
  while (i < pagesToFetch.length) {
    const batch = pagesToFetch.slice(i, i + MONGO_CONCURRENCY);
    i += MONGO_CONCURRENCY;

    const results = await Promise.all(
      batch.map(async (page) => {
        try {
          const response = await fetch(`${serverEnv.BACKEND_URL}/api/repo/getAllRepos/${userId}?page=${page}&limit=${MONGO_PAGE_SIZE}`, {
            cache: "no-store",
            headers: { "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
          });
          if (!response.ok) return null;
          return (await response.json().catch(() => null)) as MongoListLite;
        } catch {
          return null;
        }
      }),
    );

    for (const payload of results) {
      if (!payload) return { byMainUrl, ok: false, complete: false };
      for (const repo of payload.data ?? []) {
        if (repo.main_url) byMainUrl.set(repo.main_url, repo);
      }
    }
  }

  return { byMainUrl, ok: true, complete: upperBound >= totalPages };
}

function hasCode(obj: Record<string, string> | null | undefined): boolean {
  if (!obj) return false;
  return Object.keys(obj).length > 0;
}

/**
 * Distils the paginated Mongo listing down to the only thing the Library list needs from it: does
 * the main repo — and each of its subs — hold any pushed code. The full documents (every file of
 * every repo) are thrown away after this, so what gets cached is small.
 */
function deriveFlags(mongo: MongoLiteResult): LibraryCodeFlags {
  const flags: LibraryCodeFlags = {};

  for (const [mainUrl, doc] of mongo.byMainUrl) {
    const subs: Record<string, boolean> = {};
    for (const sub of doc.collections_files ?? []) {
      const name = sub.sub_url ?? sub.name;
      if (name) subs[name] = hasCode(sub.files);
    }
    flags[mainUrl] = { hasCode: hasCode(doc.files), subs };
  }

  return flags;
}

/**
 * The Mongo half of the Library list, served from Upstash when it is warm so returning to the
 * Library does not page through every repo again. A miss performs the paginated fetch once, keeps
 * only the has-code flags of a complete read, and stores them under the caller's user id. An
 * incomplete read is never cached — a half-listed Library would silently hide repos until the TTL.
 *
 * `fresh` skips the read (but still rewrites it), which is what the Refresh button sends: an explicit
 * refresh means "I want the current truth", not "what the cache had".
 */
async function loadLibraryFlags(userId: string, fresh = false): Promise<{ flags: LibraryCodeFlags | null; trusted: boolean }> {
  if (!fresh) {
    const cached = await getCachedLibraryFlags(userId);
    if (cached) return { flags: cached, trusted: true };
  }

  const mongo = await fetchMongoLite(userId);
  if (!mongo.ok || !mongo.complete) return { flags: null, trusted: false };

  const flags = deriveFlags(mongo);
  await setCachedLibraryFlags(userId, flags);
  return { flags, trusted: true };
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const fresh = req.nextUrl.searchParams.get("fresh") === "1";
    const projects = await listLibraryProjectsForUser(user.id);

    // Flags are cached per owner, so a shared repo's has-code state comes from its owner's cache
    // rather than the viewer's. An incomplete read leaves hasCode unknown (false) for that owner.
    const ownerIds = [...new Set(projects.map((project) => project.ownerId))];
    const flagsByOwner = new Map<string, LibraryCodeFlags | null>();
    await Promise.all(
      ownerIds.map(async (ownerId) => {
        const { flags, trusted } = await loadLibraryFlags(ownerId, fresh && ownerId === user.id);
        flagsByOwner.set(ownerId, trusted ? flags : null);
      }),
    );

    const repos = projects.map((project) => {
      const codeId = project.titleCode || `Bytebin/${project.name}`;
      const ownerFlags = flagsByOwner.get(project.ownerId) ?? null;
      const repoFlags = ownerFlags ? ownerFlags[project.name] : undefined;

      const subNames = project.subRepo ?? [];

      return {
        id: project.id,
        ownerId: project.ownerId,
        ownerName: project.ownerName,
        ownerMerchantCode: project.ownerMerchantCode,
        name: project.name,
        codeId,
        repoUrl: project.repoUrl || codeId,
        hasCode: repoFlags ? repoFlags.hasCode : false,
        subFiles: subNames.map((name) => {
          const subHasCode = repoFlags ? repoFlags.subs[name] : undefined;
          return {
            id: `${project.id}:${name}`,
            name,
            path: name,
            description: "",
            codeId: `${codeId}/${name}`,
            hasCode: subHasCode ?? false,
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
