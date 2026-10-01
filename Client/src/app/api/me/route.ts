import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { getSessionUser } from "@/server/auth/get-session-user";

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);

    if (!sessionUser) {
      return NextResponse.json({ success: false, message: "Not authenticated" }, { status: 401 });
    }

    return NextResponse.json({ success: true, user: sessionUser });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
