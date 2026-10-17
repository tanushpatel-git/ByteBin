import { afterEach, describe, expect, it, vi } from "vitest";
import { getAccessToken, setAuthSnapshot, subscribeToAuth } from "./auth-store";

afterEach(() => setAuthSnapshot(null));

describe("auth store", () => {
  it("starts with no session, so a reload is anonymous until the cookie is exchanged", () => {
    expect(getAccessToken()).toBeNull();
  });

  it("keeps the token in a module variable rather than any browser storage", () => {
    setAuthSnapshot({ accessToken: "abc", user: { id: "1" } as never });

    expect(getAccessToken()).toBe("abc");

    // Tests run in the node environment, where the storage APIs are absent. The store reading and
    // writing them would fail loudly here, which is the point.
    expect(globalThis.localStorage).toBeUndefined();
    expect(globalThis.sessionStorage).toBeUndefined();
  });

  it("notifies subscribers on change and stops after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToAuth(listener);

    setAuthSnapshot({ accessToken: "one", user: { id: "1" } as never });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    setAuthSnapshot(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });
});