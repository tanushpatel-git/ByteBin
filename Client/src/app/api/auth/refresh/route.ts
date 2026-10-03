import { NextRequest, NextResponse } from "next/server";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { rotateRefreshToken } from "@/server/auth/refresh-tokens";
import { clearRefreshCookie, setRefreshCookie } from "@/server/auth/session";
import { getSessionUser } from "@/server/auth/get-session-user";
import { describeRequest, readRefreshCookie, serverError, sessionPayload } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/**
 * Exchange the httpOnly refresh cookie for a fresh short-lived access token. The presented refresh
 * token is rotated on every call, so a captured cookie is only good until the next refresh.
 */
