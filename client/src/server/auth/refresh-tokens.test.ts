import { describe, expect, it } from "vitest";
import { REFRESH_REUSE_GRACE_MS, SUPERSEDE_REASON, classifyRevokedReplay } from "./refresh-tokens";

const NOW = 1_000_000;

describe("classifyRevokedReplay", () => {
  it("reports a token a newer session retired as superseded", () => {
    const record = { revoked_at: new Date(NOW - 60_000), rotated_at: null, revoke_reason: SUPERSEDE_REASON };

    expect(classifyRevokedReplay(record, NOW)).toBe("superseded");
  });

  it("reports a token rotated moments ago as a benign race", () => {
    const record = {
      revoked_at: new Date(NOW - 5_000),
      rotated_at: new Date(NOW - 5_000),
      revoke_reason: "rotated",
    };

    expect(classifyRevokedReplay(record, NOW)).toBe("race");
  });

  it("reports a token rotated outside the grace window as reuse", () => {
    const longAgo = NOW - REFRESH_REUSE_GRACE_MS - 1;
    const record = { revoked_at: new Date(longAgo), rotated_at: new Date(longAgo), revoke_reason: "rotated" };

    expect(classifyRevokedReplay(record, NOW)).toBe("reused");
  });

  it("reports any other revoked token as reuse", () => {
    const record = { revoked_at: new Date(NOW - 1_000), rotated_at: null, revoke_reason: "logout" };

    expect(classifyRevokedReplay(record, NOW)).toBe("reused");
  });
});
