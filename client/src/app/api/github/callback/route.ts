import { NextRequest, NextResponse } from "next/server";
import { serverError } from "@/server/auth/request";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    
    return NextResponse.redirect(new URL("/dashboard/git", req.url));
  } catch (error) {
    return serverError(error);
  }
}
