import { NextResponse } from "next/server";
import connectDb from "@/server/db/connect";
import { User } from "@/server/db/models/user.model";
import { comparePassword, sessionCookieOptions, signToken } from "@/server/auth/session";

export async function POST(req: Request) {
  try {
    const { email, password }: { email?: string; password?: string } = await req.json();
    const normalizedEmail = email?.trim().toLowerCase() ?? "";

    if (!normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 400 });
    }

    await connectDb();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user?.password) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    if (!(await comparePassword(password, user.password))) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    const token = signToken({ userId: user._id.toString(), role: user.role });
    const response = NextResponse.json({
      success: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
    response.cookies.set("token", token, sessionCookieOptions);

    return response;
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}