/**
 * Token transport rules for ByteBin.
 *
 * - The access token is short-lived and lives in JavaScript memory only. It is sent by hand
 *   on every request as `Authorization: Bearer <token>` and is never written to storage.
 * - The refresh token is long-lived and lives in an httpOnly cookie the browser attaches on its
 *   own. It is stored hashed server-side and rotated on every use.
 *
 * The cookie is deliberately NOT named `token`: the API gateway used to forward `cookies.token`
 * as a `Bearer` header, which would have shipped the refresh token to every downstream service.
 */
export const REFRESH_COOKIE = "bb_refresh";

export const ACCESS_TOKEN_MAX_AGE = 15 * 60;
export const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

export const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: REFRESH_TOKEN_MAX_AGE,
} as const;

export const clearedRefreshCookieOptions = { ...refreshCookieOptions, maxAge: 0 } as const;