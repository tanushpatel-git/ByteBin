import { describe, expect, it } from "vitest";
import { SESSION_COOKIE, SESSION_MAX_AGE, clearedSessionCookieOptions, sessionCookieOptions } from "./session";

describe("session cookie config", () => {
  it("uses the shared cookie name", () => {
    expect(SESSION_COOKIE).toBe("token");
  });

  it("keeps the cookie http only and same-site", () => {
    expect(sessionCookieOptions.httpOnly).toBe(true);
    expect(sessionCookieOptions.sameSite).toBe("lax");
    expect(sessionCookieOptions.path).toBe("/");
  });

  it("expires after seven days", () => {
    expect(sessionCookieOptions.maxAge).toBe(SESSION_MAX_AGE);
    expect(SESSION_MAX_AGE).toBe(604800);
  });

  it("clears the cookie by zeroing max age", () => {
    expect(clearedSessionCookieOptions.maxAge).toBe(0);
    expect(clearedSessionCookieOptions.httpOnly).toBe(true);
  });
});
