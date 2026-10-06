import "server-only";

import { bloomProbes, type BloomSpec } from "@/server/cache/bloom";
import { getRedisClient } from "@/server/cache/redis";

/**
 * Sized for a million sign-ups at a 1% false-positive rate: ~1.2 MB of bits, 7 probes per lookup.
 * The key never expires — registered emails are permanent, and evicting them would only turn
 * every lookup back into a database query.
 */
const EMAIL_BLOOM: BloomSpec = { key: "bloom:emails", capacity: 1_000_000, errorRate: 0.01 };

function probesFor(email: string): number[] {
  return bloomProbes(EMAIL_BLOOM, email.trim().toLowerCase());
}

/**
 * `false` means the email has never been registered, so the caller may skip `findUserByEmail` and
 * insert straight away. `true` means it may exist — or the filter is unavailable — and Postgres
 * must be asked.
 *
 * Failing open is deliberate: a wrong `false` would silently skip the existence check (a
 * correctness bug), while a wrong `true` merely costs one query.
 */
export async function emailMayBeRegistered(email: string): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return true;

  try {
    const pipeline = client.pipeline();
    for (const index of probesFor(email)) pipeline.getbit(EMAIL_BLOOM.key, index);

    const bits = (await pipeline.exec()) as unknown[];
    return bits.every((bit) => Number(bit) === 1);
  } catch {
    return true;
  }
}

/**
 * Record an email that now has an account so the next sign-up attempt skips the lookup.
 * Best-effort: a missed write only costs a future query, never a wrong answer.
 */
export async function recordRegisteredEmail(email: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    const pipeline = client.pipeline();
    for (const index of probesFor(email)) pipeline.setbit(EMAIL_BLOOM.key, index, 1);
    await pipeline.exec();
  } catch {
    // ignore — the unique index on `users.email` still settles every race
  }
}
