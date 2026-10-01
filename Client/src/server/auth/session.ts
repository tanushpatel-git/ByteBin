import "server-only";

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { serverEnv } from "@/lib/env";

export const SESSION_COOKIE = "token";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

export type SessionPayload = { userId: string; role: string };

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

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_MAX_AGE,
} as const;