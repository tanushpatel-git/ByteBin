import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/server/auth/get-session-user";
import { describeDevice } from "@/lib/device";
import { REFRESH_COOKIE } from "@/lib/session";
import type { SessionUser } from "@/server/db/user.repository";
import type { SessionRequestContext } from "@/server/auth/refresh-tokens";

/** The access token only ever arrives as a bearer header — it is never read from a cookie. */
export function readBearerToken(request: Request): string | undefined {
  const header = request.headers.get("authorization");
  if (!header) return undefined;

  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return undefined;

  return token.trim() || undefined;
}

export function readRefreshCookie(request: NextRequest): string | undefined {
  return request.cookies.get(REFRESH_COOKIE)?.value || undefined;
}

export function unauthorized(message = "Not authenticated") {
  return NextResponse.json({ success: false, message, code: "unauthorized" }, { status: 401 });
}

export function serverError(error: unknown) {
  console.log(error);
  return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
}

/**
 * Resolve the caller from the bearer access token, consulting the database so role changes and
 * deleted accounts take effect immediately instead of living for the life of the token.
 */
export async function resolveAccessTokenUser(request: Request): Promise<SessionUser | null> {
  return getSessionUser(readBearerToken(request));
}

export function describeRequest(request: Request): SessionRequestContext {
  const userAgent = request.headers.get("user-agent") ?? "";
  return { userAgent, deviceInfo: describeDevice(userAgent) };
}

/**
 * Shared shape of every response that hands a client a usable session.
 * The access token is in the body (memory only); the refresh token left in the cookie.
 */
export function sessionPayload(user: SessionUser, accessToken: string, expiresIn: number) {
  return { success: true as const, accessToken, expiresIn, user };
}