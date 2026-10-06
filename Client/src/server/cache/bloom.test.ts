import { describe, expect, it } from "vitest";
import { bloomSizing } from "./bloom";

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
