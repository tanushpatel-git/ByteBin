import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthSnapshot } from "@/lib/auth/auth-store";
import { initCrossTabSync, isTokenFresh, requestPeerToken, withRefreshLock } from "./sync";

const USER = {
  id: "u1",
  name: "Tanu",
  email: "t@example.com",
  navyCode: "",
  merchantCode: "abc",
  avatarUrl: "",
  hasPassword: true,
};

function tokenWithExp(expSeconds: number): string {
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds })).toString("base64url");
  return `header.${payload}.signature`;
}

let cleanup: (() => void) | null = null;

afterEach(() => {
  cleanup?.();
  cleanup = null;
  setAuthSnapshot(null);
});

describe("isTokenFresh", () => {
  it("accepts a token whose expiry is still ahead", () => {
    expect(isTokenFresh(tokenWithExp(Math.floor(Date.now() / 1000) + 600))).toBe(true);
  });

  it("rejects expired, malformed, and missing tokens", () => {
    expect(isTokenFresh(tokenWithExp(Math.floor(Date.now() / 1000) - 600))).toBe(false);
    expect(isTokenFresh("not-a-jwt")).toBe(false);
    expect(isTokenFresh(null)).toBe(false);
  });
});

describe("cross-tab fallbacks outside a browser", () => {
  it("returns no peer token when BroadcastChannel is unavailable", async () => {
    await expect(requestPeerToken(null, 5)).resolves.toBeNull();
  });

  it("runs the refresh callback when Web Locks are unavailable", async () => {
    await expect(withRefreshLock(async () => "ok")).resolves.toBe("ok");
  });
});

describe("initCrossTabSync", () => {
  it("clears the query cache when the signed-in account changes", () => {
    const clear = vi.fn();
    cleanup = initCrossTabSync({ clear } as never);

    setAuthSnapshot({ accessToken: "a", user: USER });
    expect(clear).toHaveBeenCalledTimes(1);

    // A profile update keeps the same account and must not throw the cache away.
    setAuthSnapshot({ accessToken: "b", user: USER });
    expect(clear).toHaveBeenCalledTimes(1);

    setAuthSnapshot(null);
    expect(clear).toHaveBeenCalledTimes(2);
  });
});
