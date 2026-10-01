export const SESSION_COOKIE = "token";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_MAX_AGE,
} as const;

export const clearedSessionCookieOptions = { ...sessionCookieOptions, maxAge: 0 } as const;
