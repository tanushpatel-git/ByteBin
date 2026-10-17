import { NextRequest, NextResponse } from "next/server";
import { revokeCliToken } from "@/server/auth/cli-tokens";
import { readBearerToken, serverError } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/**
 * Revoke the presented CLI token server-side. Idempotent on purpose: a token that is already gone
 * (expired, revoked by a web "log out everywhere", or replayed from a deleted credentials file) is
 * still an outcome the caller wanted, so `byte logout` never fails on it.
 */
export async function POST(req: NextRequest) {
  try {
    await revokeCliToken(readBearerToken(req), "logout");
    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
