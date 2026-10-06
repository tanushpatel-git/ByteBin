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
