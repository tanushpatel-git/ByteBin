import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import {
  isUuid,
  listSavedConversations,
  saveConversation,
  titleFromMessages,
  validateConversationMessages,
} from "@/server/db/conversation.repository";

export const dynamic = "force-dynamic";

async function authorizeProject(req: NextRequest, projectId: unknown) {
  const user = await resolveAccessTokenUser(req);
  if (!user) return { response: unauthorized() } as const;
  if (!isUuid(projectId)) {
    return { response: NextResponse.json({ success: false, message: "Valid projectId required" }, { status: 400 }) } as const;
  }
  const project = await findProjectByIdForUser(user.id, projectId);
  if (!project) {
    return { response: NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 }) } as const;
  }
  return { user, projectId } as const;
}

/** Lists only permanent conversations owned by the signed-in user for this repo. */
export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeProject(req, req.nextUrl.searchParams.get("projectId"));
    if ("response" in auth) return auth.response;
    const conversations = await listSavedConversations(auth.user.id, auth.projectId);
    return NextResponse.json({ success: true, conversations });
  } catch (error) {
    return serverError(error);
  }
}

/** Promotes a temporary transcript to saved storage, preserving its client-generated ID and order. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const projectId = body?.projectId;
    const auth = await authorizeProject(req, projectId);
    if ("response" in auth) return auth.response;
    if (!isUuid(body?.conversationId)) {
      return NextResponse.json({ success: false, message: "Valid conversationId required" }, { status: 400 });
    }
    const messages = validateConversationMessages(body?.messages);
    if (!messages) {
      return NextResponse.json({ success: false, message: "Invalid conversation messages" }, { status: 400 });
    }
    const requestedTitle = typeof body?.title === "string" ? body.title.trim() : "";
    if (requestedTitle.length > 80) {
      return NextResponse.json({ success: false, message: "Title must be 80 characters or fewer" }, { status: 400 });
    }
    const title = requestedTitle || titleFromMessages(messages);
    const conversation = await saveConversation(auth.user.id, auth.projectId, body.conversationId, title, messages);
    if (!conversation) {
      return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, conversation }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
