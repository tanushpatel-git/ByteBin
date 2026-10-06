import "server-only";

import { bloomProbes, type BloomSpec } from "@/server/cache/bloom";

/**
 * Sized for a million sign-ups at a 1% false-positive rate: ~1.2 MB of bits, 7 probes per lookup.
 * The key never expires — registered emails are permanent, and evicting them would only turn
 * every lookup back into a database query.
 */
const EMAIL_BLOOM: BloomSpec = { key: "bloom:emails", capacity: 1_000_000, errorRate: 0.01 };

function probesFor(email: string): number[] {
  return bloomProbes(EMAIL_BLOOM, email.trim().toLowerCase());
}
