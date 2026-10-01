import { NextResponse } from "next/server";
import connectDb from "@/server/db/connect";
import { User } from "@/server/db/models/user.model";
import { hashPassword, sessionCookieOptions, signToken } from "@/server/auth/session";
import { nanoid } from "nanoid";
import { AUTH_ROLES, AuthRole } from "@/features/auth/lib/validation";

export async function POST(req: Request) {
  try {
    const { name, email, password, role }: { name?: string; email?: string; password?: string; role?: string } = await req.json();

    const trimmedName = name?.trim() ?? "";
    const normalizedEmail = email?.trim().toLowerCase() ?? "";
    const requestedRole = AUTH_ROLES.includes(role as AuthRole) ? (role as AuthRole) : undefined;

    if (!trimmedName || !normalizedEmail || !password) {
      return NextResponse.json({ success: false, message: "Name, email and password are required." }, { status: 400 });
    }

    await connectDb();

    if (await User.findOne({ email: normalizedEmail })) {
      return NextResponse.json({ success: false, message: "An account with that email already exists." }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      merchantCode: nanoid(10),
      ...(requestedRole ? { role: requestedRole } : {}),
    });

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