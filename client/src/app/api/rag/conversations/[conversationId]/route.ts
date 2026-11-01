import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { getSavedConversation, isUuid, removeSavedConversation, renameConversation } from "@/server/db/conversation.repository";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ conversationId: string }> };

async function authorize(req: NextRequest, conversationId: string) {
  const user = await resolveAccessTokenUser(req);
  if (!user) return { response: unauthorized() } as const;
  if (!isUuid(conversationId)) {
    return { response: NextResponse.json({ success: false, message: "Valid conversationId required" }, { status: 400 }) } as const;
  }
  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!isUuid(projectId)) {
    return { response: NextResponse.json({ success: false, message: "Valid projectId required" }, { status: 400 }) } as const;
  }
  const project = await findProjectByIdForUser(user.id, projectId);
  if (!project) {
    return { response: NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 }) } as const;
  }
  return { user, projectId } as const;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const { conversationId } = await params;
    const auth = await authorize(req, conversationId);
    if ("response" in auth) return auth.response;
    const conversation = await getSavedConversation(auth.user.id, auth.projectId, conversationId);
    if (!conversation) return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    return NextResponse.json({ success: true, conversation });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { conversationId } = await params;
    const auth = await authorize(req, conversationId);
    if ("response" in auth) return auth.response;
    const body = (await req.json().catch(() => null)) as { title?: unknown } | null;
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 80) {
      return NextResponse.json({ success: false, message: "Title must be between 1 and 80 characters" }, { status: 400 });
    }
    const updated = await renameConversation(auth.user.id, auth.projectId, conversationId, title);
    if (!updated) return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    return NextResponse.json({ success: true, title });
  } catch (error) {
    return serverError(error);
  }
}

/** Explicit, permanent delete endpoint; the UI asks for confirmation before calling it. */
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const { conversationId } = await params;
    const auth = await authorize(req, conversationId);
    if ("response" in auth) return auth.response;
    const deleted = await removeSavedConversation(auth.user.id, auth.projectId, conversationId);
    if (!deleted) return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
