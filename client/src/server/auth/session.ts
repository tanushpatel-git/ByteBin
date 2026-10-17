import "server-only";

import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { REFRESH_COOKIE, clearedRefreshCookieOptions, refreshCookieOptions } from "@/lib/session";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function setRefreshCookie(response: NextResponse, token: string) {
  response.cookies.set(REFRESH_COOKIE, token, refreshCookieOptions);
  return response;
}

export function clearRefreshCookie(response: NextResponse) {
  response.cookies.set(REFRESH_COOKIE, "", clearedRefreshCookieOptions);
  return response;
}