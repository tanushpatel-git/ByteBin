import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { isUuid, removeSavedConversation } from "@/server/db/conversation.repository";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const { conversationId } = await params;
    const projectId = req.nextUrl.searchParams.get("projectId");
    if (!isUuid(conversationId) || !isUuid(projectId)) {
      return NextResponse.json({ success: false, message: "Valid conversationId and projectId required" }, { status: 400 });
    }
    const project = await findProjectByIdForUser(user.id, projectId);
    if (!project) return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    const removed = await removeSavedConversation(user.id, projectId, conversationId);
    if (!removed) return NextResponse.json({ success: false, message: "Conversation not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
