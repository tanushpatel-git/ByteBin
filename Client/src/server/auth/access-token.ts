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
