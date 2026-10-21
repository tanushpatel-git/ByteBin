import "server-only";

import { cacheDelete, cacheGet, cacheSet } from "./redis";

/**
 * Upstash-backed caches for the Library section, so opening it (or re-entering it) does not reload
 * every repo from Mongo again and again.
 *
 * Two things are cached, both keyed by the signed-in user so one account can never read another's:
 *
 * 1. `lib:flags:{userId}` — the compact "does this repo/sub have code pushed" map distilled from
 *    the paginated Mongo listing the Library list needs. The Postgres half of the list (repo rows,
 *    code ids, sub names) is always read live, so it can never go stale; only the Mongo-derived
 *    flags are cached.
 * 2. `lib:code:{userId}:{projectId}` — one repo's full file tree for the code viewer, authorized
 *    against the Postgres row before the cache is touched.
 *
 * Every write path (create / delete / push) drops the keys it invalidated, and both entries also
 * carry a TTL so a missed invalidation still self-heals.
 */

/**
 * How long a Library listing's Mongo flags stay fresh before they are re-read. Kept short: a raw CLI
 * push (which cannot invalidate the key) must never hide "has code" for long, and the Library's
 * Refresh button bypasses the cache entirely whenever the user asks for the truth.
 */
export const LIBRARY_FLAGS_TTL = 90;

/**
 * How long one repo's file tree stays fresh before it is re-read from Mongo. Web pushes invalidate
 * this key outright; for pushes that bypass this app the TTL is the upper bound, and the viewer's
 * Reload button bypasses the cache on demand.
 */
export const REPO_CODE_TTL = 180;

/** A repo/sub's "has code pushed" flag, as derived from the Mongo listing. */
export type LibraryCodeFlags = Record<string, { hasCode: boolean; subs: Record<string, boolean> }>;

const MAX_CACHEABLE_BYTES = 1_000_000;

export const libraryFlagsKey = (userId: string) => `lib:flags:${userId}`;
export const repoCodeKey = (userId: string, projectId: string) => `lib:code:${userId}:${projectId}`;

/** Reads the cached "has code" flags for a user's Library — null on a miss (or when Redis is off). */
export async function getCachedLibraryFlags(userId: string): Promise<LibraryCodeFlags | null> {
  return cacheGet<LibraryCodeFlags>(libraryFlagsKey(userId));
}

/**
 * Stores the flags for a user's Library. Payloads over 1 MB are skipped: a repo too large to cache
 * cheaply is better re-read than held in Redis, and the TTL would evict it soon anyway.
 */
export async function setCachedLibraryFlags(userId: string, flags: LibraryCodeFlags): Promise<void> {
  if (JSON.stringify(flags).length > MAX_CACHEABLE_BYTES) return;
  await cacheSet(libraryFlagsKey(userId), flags, LIBRARY_FLAGS_TTL);
}

/** Reads one repo's cached file tree — null on a miss. Only call after the owner was verified. */
export async function getCachedRepoCode<T>(userId: string, projectId: string): Promise<T | null> {
  return cacheGet<T>(repoCodeKey(userId, projectId));
}

/** Stores one repo's file tree, skipping payloads that are too large to hold economically. */
export async function setCachedRepoCode(userId: string, projectId: string, repo: unknown): Promise<void> {
  if (JSON.stringify(repo).length > MAX_CACHEABLE_BYTES) return;
  await cacheSet(repoCodeKey(userId, projectId), repo, REPO_CODE_TTL);
}

/**
 * Drops every Library cache entry a mutation can touch: the flags map (a create/delete/push changes
 * what has code) and, when a project id is known, that repo's file tree.
 */
export async function invalidateLibraryCache(userId: string, projectId?: string): Promise<void> {
  await cacheDelete(libraryFlagsKey(userId));
  if (projectId) await cacheDelete(repoCodeKey(userId, projectId));
}
