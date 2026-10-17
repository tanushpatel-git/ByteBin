import { createHash } from "node:crypto";

/**
 * A Bloom filter is a probabilistic set: it can answer "definitely not a member" with certainty and
 * "maybe" otherwise, so callers can skip an expensive lookup on the certain-no path. It never
 * produces a false negative — only false positives, which cost one extra query.
 *
 * This file holds the pure maths (sizing + probe derivation) with no Redis dependency, so it stays
 * unit-testable. The storage half lives in `@/server/auth/email-bloom`.
 */
export type BloomSpec = {
  /** Key the bit array lives under. */
  key: string;
  /** How many members the filter is sized for before the false-positive rate starts climbing. */
  capacity: number;
  /** Target false-positive rate as a fraction, e.g. 0.01 for 1%. */
  errorRate: number;
};

/**
 * The standard optimal pair: m = -n·ln(p)/(ln2)² bits and k = (m/n)·ln2 probes.
 * For 1,000,000 members at 1% that is ~9.6M bits (1.2 MB) and 7 probes.
 */
export function bloomSizing({ capacity, errorRate }: Pick<BloomSpec, "capacity" | "errorRate">): {
  bits: number;
  hashes: number;
} {
  const bits = Math.ceil((-capacity * Math.log(errorRate)) / Math.LN2 ** 2);
  const hashes = Math.max(1, Math.round((bits / capacity) * Math.LN2));
  return { bits, hashes };
}

/**
 * Kirsch–Mitzenmacher double hashing: one SHA-256 supplies two 32-bit halves and probe i is
 * h1 + i·h2 (mod m). A single digest therefore synthesises k well-spread probes, and — unlike
 * salting per process — the result is identical in every instance, which is required because bits
 * written by one serverless process must be readable by all the others.
 *
 * h2 is forced odd so the stride never cycles through a subset of the array.
 */
export function bloomProbes(spec: BloomSpec, value: string): number[] {
  const { bits, hashes } = bloomSizing(spec);

  const digest = createHash("sha256").update(value).digest();
  const h1 = digest.readUInt32BE(0);
  // `| 1` runs through ToInt32, so `>>> 0` puts the result back in unsigned range: without it a
  // stride above 2^31 goes negative and probes index outside the array — a false negative, which a
  // Bloom filter must never produce.
  const h2 = (digest.readUInt32BE(4) | 1) >>> 0;

  const probes: number[] = [];
  // h1 + i·h2 stays far below 2^53, so the arithmetic is exact without BigInt.
  for (let i = 0; i < hashes; i++) probes.push((h1 + i * h2) % bits);
  return probes;
}
