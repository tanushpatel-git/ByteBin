import { NextResponse } from "next/server";
import { findUserByEmail } from "@/server/db/find-user-by-email";
import { comparePassword, setSessionCookie } from "@/server/auth/session";

export async function POST(req: Request) {
  try {
    const { email, password }: { email?: string; password?: string } = await req.json();
    const normalizedEmail = email?.trim().toLowerCase() ?? "";

    if (!normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 400 });
    }

    const user = await findUserByEmail(normalizedEmail);

    if (!user?.password || !(await comparePassword(password, user.password))) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    const response = NextResponse.json({
      success: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });

    return setSessionCookie(response, { userId: user._id.toString(), role: user.role });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
