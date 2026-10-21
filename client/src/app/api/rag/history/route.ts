import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { clearChatHistory, loadChatHistory } from "@/server/db/chat-history.repository";

export const dynamic = "force-dynamic";

/**
 * Reads the signed-in user's saved conversation for one repo, or clears it. The project is always
 * authorized against the Postgres row first, so the history row — which carries that same user and
 * project id — can only ever be touched by its owner.
 *
 * A `GET` returns whatever was saved (empty when nothing is stored, history is expired, or the table
 * is missing); `DELETE` is the "forget everything I said" path behind the toggle and the clear
 * button in the chat panel. Reads are synchronous on purpose — the thread is needed the moment the
 * panel opens — while writes go through the Kafka queue (see `server/kafka/producer.ts`).
 */

async function authorize(
  req: NextRequest,
): Promise<{ ok: true; userId: string; projectId: string } | { ok: false; response: NextResponse }> {
  const user = await resolveAccessTokenUser(req);
  if (!user) return { ok: false, response: unauthorized() };

  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "projectId required" }, { status: 400 }),
    };
  }

  const project = await findProjectByIdForUser(user.id, projectId);
  if (!project) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 }),
    };
  }

  return { ok: true, userId: user.id, projectId };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorize(req);
    if (!auth.ok) return auth.response;

    const messages = await loadChatHistory(auth.userId, auth.projectId);
    return NextResponse.json({ success: true, messages });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await authorize(req);
    if (!auth.ok) return auth.response;

    await clearChatHistory(auth.userId, auth.projectId);
    return NextResponse.json({ success: true, message: "Conversation cleared" });
  } catch (error) {
    return serverError(error);
  }
}
