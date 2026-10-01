import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/server/db/connect";
import { User, UserDocument } from "@/server/db/models/user.model";
import { SESSION_COOKIE, verifyToken } from "@/server/auth/session";
import { cacheGet, cacheSet } from "@/server/cache/redis";
import { toSessionUser, SessionUser } from "@/server/db/user.repository";

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (!token) return NextResponse.json({ success: false, message: "Not authenticated" }, { status: 401 });

    const payload = verifyToken(token);
    if (!payload?.userId) return NextResponse.json({ success: false, message: "Invalid token" }, { status: 401 });

    const cacheKey = `user:${payload.userId}`;
    const cached = await cacheGet<SessionUser>(cacheKey);
    if (cached) return NextResponse.json({ success: true, user: cached, fromCache: true });

    await connectDb();
    const user = (await User.findById(payload.userId).select("-password")) as UserDocument | null;
    if (!user) return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });

    const sessionUser = toSessionUser(user);
    await cacheSet(cacheKey, sessionUser, 3600);

    return NextResponse.json({ success: true, user: sessionUser });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}