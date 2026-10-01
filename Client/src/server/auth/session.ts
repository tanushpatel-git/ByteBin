import "server-only";

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { SESSION_COOKIE, clearedSessionCookieOptions, sessionCookieOptions } from "@/lib/session";

export type SessionPayload = { userId: string; role: string };

export { SESSION_COOKIE, sessionCookieOptions, clearedSessionCookieOptions };

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: SessionPayload) {
  return jwt.sign(payload, serverEnv.JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string) {
  return jwt.verify(token, serverEnv.JWT_SECRET) as SessionPayload;
}

export function setSessionCookie(response: NextResponse, payload: SessionPayload) {
  response.cookies.set(SESSION_COOKIE, signToken(payload), sessionCookieOptions);
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", clearedSessionCookieOptions);
  return response;
}
