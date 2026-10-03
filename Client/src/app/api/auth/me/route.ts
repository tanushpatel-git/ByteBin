import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export const dynamic = "force-dynamic";

/**
 * The source of truth for "who am I". After a browser reload the in-memory access token is gone,
 * so the client refreshes first and then asks here, rather than trusting a cached user object.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    return NextResponse.json({ success: true, user });
  } catch (error) {
    return serverError(error);
  }
}