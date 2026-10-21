import "server-only";

import { cacheDelete, cacheGet, cacheSet } from "./redis";

/**
 * Marker for "this repo was indexed for RAG recently", stored in Upstash so opening the AI chat does
 * not reload the whole repo from Mongo and re-embed it every time.
 *
 * The marker only records that an index exists (and its size) — never whether the code is current.
 * It is dropped on every push through this app, and it expires on its own after
 * {@link RAG_INDEX_TTL}, so a change that bypasses the app (a raw CLI push) is picked up at worst
 * after that window, or immediately via the chat's explicit **Index** button (`force: true`).
 */

export const RAG_INDEX_TTL = 30 * 60;

export type RagIndexMarker = {
  chunks: number;
  files: number;
  indexedAt: number;
};

export const ragIndexKey = (userId: string, projectId: string) => `rag:idx:${userId}:${projectId}`;

/** The stored marker for one repo, or null when it was never indexed (or the marker expired). */
export async function getRagIndexMarker(userId: string, projectId: string): Promise<RagIndexMarker | null> {
  return cacheGet<RagIndexMarker>(ragIndexKey(userId, projectId));
}

/** Records a successful index so the next open can skip the work. */
export async function setRagIndexMarker(userId: string, projectId: string, chunks: number, files: number): Promise<void> {
  await cacheSet(ragIndexKey(userId, projectId), { chunks, files, indexedAt: Date.now() }, RAG_INDEX_TTL);
}

/** Drops the marker — called when a push changed the code the marker claims to describe. */
export async function clearRagIndexMarker(userId: string, projectId: string): Promise<void> {
  await cacheDelete(ragIndexKey(userId, projectId));
}
