import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

async function relay(req: NextRequest, path: string, method: "POST" | "PUT") {
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ success: false, message: "Sign in with the Bytebin CLI first." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ success: false, message: "A JSON request body is required." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${serverEnv.BACKEND_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: authorization },
      body: JSON.stringify(body),
    });
    const payload = await upstream.json().catch(() => ({ success: false, message: "The code service returned an invalid response." }));
    return NextResponse.json(payload, { status: upstream.status });
  } catch {
    return NextResponse.json({ success: false, message: "The code service is temporarily unavailable." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  return relay(req, "/api/push/execute", "POST");
}
