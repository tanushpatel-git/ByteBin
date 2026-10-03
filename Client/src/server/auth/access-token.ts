import "server-only";

import jwt from "jsonwebtoken";
import { serverEnv } from "@/lib/env";
import { ACCESS_TOKEN_MAX_AGE } from "@/lib/session";

export const ACCESS_TOKEN_TYPE = "access";

const ISSUER = "bytebin";
const AUDIENCE = "bytebin-api";

export type SessionPayload = { userId: string; role: string };

export type AccessTokenPayload = SessionPayload & { type: typeof ACCESS_TOKEN_TYPE };

export { ACCESS_TOKEN_MAX_AGE };

/**
 * The access token is deliberately signed with the same shared secret that `blog-service`
 * already verifies, so downstream microservices keep working unchanged. The `type` claim stops a
 * token minted for any other purpose from being accepted here.
 */
export function signAccessToken({ userId, role }: SessionPayload) {
  return jwt.sign({ userId, role, type: ACCESS_TOKEN_TYPE }, serverEnv.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_MAX_AGE,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, serverEnv.JWT_SECRET, {
    issuer: ISSUER,
    audience: AUDIENCE,
  }) as jwt.JwtPayload & Partial<AccessTokenPayload>;

  if (decoded.type !== ACCESS_TOKEN_TYPE || typeof decoded.userId !== "string" || typeof decoded.role !== "string") {
    throw new Error("Unexpected access token");
  }

  return { userId: decoded.userId, role: decoded.role, type: decoded.type };
}