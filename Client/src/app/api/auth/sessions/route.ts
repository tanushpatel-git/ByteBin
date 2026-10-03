import { NextRequest, NextResponse } from "next/server";
import { listActiveSessions } from "@/server/auth/refresh-tokens";
import { hashRefreshToken } from "@/server/auth/refresh-token-secret";
import connectDb from "@/server/db/connect";
import { RefreshToken } from "@/server/db/models/refresh-token.model";
import { readRefreshCookie, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/** Every live session for the caller, so they can tell "Chrome laptop" from "Mobile" and kill one. */
