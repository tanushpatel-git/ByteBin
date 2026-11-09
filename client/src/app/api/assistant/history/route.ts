import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import {
  listAssistantConversations,
  loadAssistantConversation,
  publishAssistantConversationDelete,
  publishAssistantConversationSave,
} from "@/server/db/assistant-history.repository";
import { sanitizeHistory } from "@/server/db/chat-history.repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const conversationId = req.nextUrl.searchParams.get("conversationId");
    if (!conversationId) {
      return NextResponse.json({ success: true, conversations: await listAssistantConversations(user.id) });
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return NextResponse.json({ success: false, message: "A valid conversationId is required." }, { status: 400 });
    }
    const conversation = await loadAssistantConversation(user.id, conversationId);
    if (!conversation) return NextResponse.json({ success: false, message: "Conversation not found." }, { status: 404 });
    return NextResponse.json({ success: true, ...conversation });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const body = await req.json().catch(() => ({}));
    const conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return NextResponse.json({ success: false, message: "A valid conversationId is required." }, { status: 400 });
    }
    const messages = sanitizeHistory(body?.messages);
    if (!messages.length) return NextResponse.json({ success: false, message: "There is no conversation to save." }, { status: 400 });

    const summary = typeof body?.summary === "string" ? body.summary.slice(0, 12000) : "";
    const queued = await publishAssistantConversationSave(user.id, conversationId, messages, summary);
    if (!queued) {
      return NextResponse.json({ success: false, message: "History was not saved. Kafka is unavailable; try again." }, { status: 503 });
    }
    return NextResponse.json({ success: true, message: "History queued for saving." }, { status: 202 });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const conversationId = req.nextUrl.searchParams.get("conversationId") || "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return NextResponse.json({ success: false, message: "A valid conversationId is required." }, { status: 400 });
    }
    const queued = await publishAssistantConversationDelete(user.id, conversationId);
    if (!queued) return NextResponse.json({ success: false, message: "Could not queue conversation deletion. Try again." }, { status: 503 });
    return NextResponse.json({ success: true, message: "Conversation deletion queued." }, { status: 202 });
  } catch (error) {
    return serverError(error);
  }
}
