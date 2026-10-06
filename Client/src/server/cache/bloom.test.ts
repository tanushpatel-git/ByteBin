import { describe, expect, it } from "vitest";
import { bloomProbes, bloomSizing, type BloomSpec } from "./bloom";

/** The bitmap half of a Bloom filter, in memory — the same bits Redis stores as a string. */
function makeFilter(spec: BloomSpec) {
  const { bits } = bloomSizing(spec);
  const bytes = new Uint8Array(Math.ceil(bits / 8));

  return {
    add(value: string) {
      for (const i of bloomProbes(spec, value)) bytes[i >> 3] |= 1 << (i & 7);
    },
    has(value: string) {
      return bloomProbes(spec, value).every((i) => (bytes[i >> 3] & (1 << (i & 7))) !== 0);
    },
  };
}

describe("bloomSizing", () => {
  it("picks the standard optimal bit count and probe count", () => {
    const { bits, hashes } = bloomSizing({ capacity: 1_000_000, errorRate: 0.01 });

    expect(bits).toBeGreaterThan(9_500_000);
    expect(bits).toBeLessThan(9_700_000);
    expect(hashes).toBe(7);
  });

  it("trades bits for a tighter error rate", () => {
    const loose = bloomSizing({ capacity: 100_000, errorRate: 0.1 });
    const tight = bloomSizing({ capacity: 100_000, errorRate: 0.001 });

    expect(tight.bits).toBeGreaterThan(loose.bits);
    expect(tight.hashes).toBeGreaterThan(loose.hashes);
  });
});

describe("bloomProbes", () => {
  const spec: BloomSpec = { key: "test", capacity: 10_000, errorRate: 0.01 };

  it("is deterministic, so one process reads the bits another wrote", () => {
    expect(bloomProbes(spec, "ada@example.com")).toEqual(bloomProbes(spec, "ada@example.com"));
  });

  it("stays inside the array and spreads across k distinct slots", () => {
    const { bits } = bloomSizing(spec);

    for (const email of ["a@b.co", "ada@example.com", "z99+tag@sub.domain.io"]) {
      const probes = bloomProbes(spec, email);

      expect(probes).toHaveLength(7);
      expect(new Set(probes).size).toBe(7);
      probes.forEach((index) => expect(index).toBeLessThan(bits));
    }
  });

  it("maps different emails to different slots", () => {
    expect(bloomProbes(spec, "ada@example.com")).not.toEqual(bloomProbes(spec, "grace@example.com"));
  });
});

describe("filter behaviour", () => {
  const spec: BloomSpec = { key: "test", capacity: 10_000, errorRate: 0.01 };

  it("never reports a member that was not added", () => {
    const filter = makeFilter(spec);
    const members = Array.from({ length: 5_000 }, (_, i) => `user${i}@example.com`);
    members.forEach((email) => filter.add(email));

    expect(members.every((email) => filter.has(email))).toBe(true);
  });

  it("keeps false positives near the configured rate", () => {
    const filter = makeFilter(spec);
    for (let i = 0; i < 5_000; i++) filter.add(`user${i}@example.com`);

    const strangers = Array.from({ length: 5_000 }, (_, i) => `stranger${i}@example.com`);
    const falsePositives = strangers.filter((email) => filter.has(email)).length;

    expect(falsePositives / strangers.length).toBeLessThan(0.05);
  });
});
