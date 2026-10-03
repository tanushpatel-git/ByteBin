import { describe, expect, it } from "vitest";
import {
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  clearedRefreshCookieOptions,
  refreshCookieOptions,
} from "./session";

describe("refresh cookie config", () => {
  it("does not reuse the old session cookie name", () => {
    // `token` was previously laundered into a Bearer header by the API gateway; the refresh token
    // must never sit under a name anything else reads.
    expect(REFRESH_COOKIE).not.toBe("token");
    expect(REFRESH_COOKIE).toBe("bb_refresh");
  });

  it("keeps the cookie http only so JavaScript cannot read it", () => {
    expect(refreshCookieOptions.httpOnly).toBe(true);
  });

  it("stays same-site and scoped to the whole origin", () => {
    expect(refreshCookieOptions.sameSite).toBe("lax");
    expect(refreshCookieOptions.path).toBe("/");
  });

  it("keeps the access token short and the refresh token long", () => {
    expect(ACCESS_TOKEN_MAX_AGE).toBe(900);
    expect(REFRESH_TOKEN_MAX_AGE).toBe(604800);
    expect(refreshCookieOptions.maxAge).toBe(REFRESH_TOKEN_MAX_AGE);
  });

  it("clears the cookie by zeroing max age", () => {
    expect(clearedRefreshCookieOptions.maxAge).toBe(0);
    expect(clearedRefreshCookieOptions.httpOnly).toBe(true);
  });
});