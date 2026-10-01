import { NextResponse } from "next/server";
import connectDb from "@/server/db/connect";
import { User, UserDocument } from "@/server/db/models/user.model";
import { sessionCookieOptions, signToken } from "@/server/auth/session";
import { verifyFirebaseIdToken } from "@/lib/firebase/verify";
import { AUTH_ROLES, AuthRole } from "@/features/auth/lib/validation";
import { nanoid } from "nanoid";

export async function POST(req: Request) {
  try {
    const { idToken, role }: { idToken?: string; role?: string } = await req.json();
    if (!idToken) return NextResponse.json({ success: false, message: "Missing Firebase ID token." }, { status: 400 });

    const requestedRole = AUTH_ROLES.includes(role as AuthRole) ? (role as AuthRole) : undefined;
    const profile = await verifyFirebaseIdToken(idToken);

    await connectDb();

    const existing = (await User.findOne({ email: profile.email })) as UserDocument | null;
    const user = existing
      ? await User.findByIdAndUpdate(
          existing._id,
          { firebaseUid: profile.uid, authProvider: profile.provider, ...(requestedRole ? { role: requestedRole } : {}) },
          { new: true },
        )
      : await User.create({
          name: profile.name,
          email: profile.email,
          merchantCode: nanoid(10),
          firebaseUid: profile.uid,
          authProvider: profile.provider,
          ...(requestedRole ? { role: requestedRole } : {}),
        });

    if (!user) return NextResponse.json({ success: false, message: "We couldn’t create your account." }, { status: 500 });

    const token = signToken({ userId: user._id.toString(), role: user.role });
    const response = NextResponse.json({
      success: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
    response.cookies.set("token", token, sessionCookieOptions);

    return response;
  } catch (error) {
    console.log(error);
    return NextResponse.json({ success: false, message: "We couldn’t verify that sign-in. Please try again." }, { status: 401 });
  }
}