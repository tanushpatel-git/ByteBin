import "server-only";

import { serverEnv } from "@/lib/env";
import { purgeUserCache } from "@/server/cache/user-cache";
import { deleteUser } from "@/server/db/user.repository";

type GatewayResponse = { success?: boolean; message?: string };

/** Raised when the data service cannot confirm the Mongo/embedding purge, so the account is kept. */
export class AccountCleanupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountCleanupError";
  }
}

/**
 * Removes the user's Mongo repo documents and the Postgres embeddings that do not cascade with the
 * `users` row. llms-service derives the owner from the verified access token, so this request can
 * only ever purge the caller's own data — the body carries no user id.
 *
 * This runs before the Postgres row is deleted: once the user is gone the access token no longer
 * resolves, so a cleanup that failed afterwards could never be retried. The purge is idempotent.
 */
async function purgeServiceData(accessToken: string): Promise<void> {
  if (!serverEnv.BACKEND_URL) {
    throw new AccountCleanupError("The data service is not configured. Please try again later.");
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${serverEnv.BACKEND_URL}/api/rag/purge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    throw new AccountCleanupError("We couldn’t reach the data service. Please try again.");
  }

  const payload = (await upstream.json().catch(() => null)) as GatewayResponse | null;

  if (!upstream.ok || payload?.success === false) {
    throw new AccountCleanupError(payload?.message || "We couldn’t delete your stored data. Please try again.");
  }
}

/**
 * Cross-store account deletion: Mongo repos and embeddings first, then the Postgres user (whose
 * foreign keys cascade to every session and related row), then the user's Redis keys. Redis is last
 * and best-effort because it only holds caches with a TTL; the databases are the sources of truth.
 */
export async function deleteAccount(userId: string, email: string, accessToken: string): Promise<string | null> {
  await purgeServiceData(accessToken);

  const deletedId = await deleteUser(userId);
  if (!deletedId) return null;

  await purgeUserCache(userId, email);
  return deletedId;
}
