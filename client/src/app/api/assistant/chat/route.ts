import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { runAssistant } from "@/server/assistant/assistant.service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = await req.json().catch(() => ({}));
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const cleaned = messages
      .filter((m: unknown): m is { role: string; content: string } => !!m && typeof m === "object" && ( (m as {role?:unknown}).role === "user" || (m as {role?:unknown}).role === "assistant") && typeof (m as {content?:unknown}).content === "string")
      .map((m: { role: string; content: string }) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 4000) }))
      .slice(-40);

    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== "user") {
      return NextResponse.json({ success: false, message: "Send a message first." }, { status: 400 });
    }

    const summary = typeof body?.summary === "string" ? body.summary.slice(0, 12000) : "";
    const result = await runAssistant(user.id, user.name, cleaned, summary);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return serverError(error);
  }
}
