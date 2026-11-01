import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { readBearerToken, resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { findProjectByIdForUser } from "@/server/db/project.repository";
import { MAX_MESSAGE_CHARS, sanitizeHistory } from "@/server/db/chat-history.repository";
import { appendConversationTurn, getSavedConversation, isUuid, type ConversationSource } from "@/server/db/conversation.repository";

export const dynamic = "force-dynamic";

/** Bounded so a hostile client cannot paste an unbounded conversation into the model request. */
const MAX_QUESTION_CHARS = 8000;

type QueryBody = {
  projectId?: string;
  question?: string;
  /** Prior turns of the conversation, so the model answers with context instead of from scratch. */
  history?: unknown;
  /** Permanent conversation identity. Omitted for session-only conversations. */
  conversationId?: string;
  /** Idempotency key for this completed user/assistant exchange. */
  turnId?: string;
  /** False for temporary conversations; true for saved or auto-saved conversations. */
  persist?: boolean;
};

export async function POST(req: NextRequest) {
  try {
    const token = readBearerToken(req);
    const user = await resolveAccessTokenUser(req);
    if (!user || !token) return unauthorized();

    const body = (await req.json().catch(() => null)) as QueryBody | null;
    const projectId = body?.projectId;
    const question = body?.question?.trim();
    if (!projectId || !question) return NextResponse.json({ success: false, message: "projectId and question required" }, { status: 400 });
    if (question.length > MAX_QUESTION_CHARS) {
      return NextResponse.json({ success: false, message: "Question is too long" }, { status: 400 });
    }

    const project = await findProjectByIdForUser(user.id, projectId);
    if (!project) return NextResponse.json({ success: false, message: "Repo not found" }, { status: 404 });

    const persist = body?.persist === true;
    if (persist && (!isUuid(body?.conversationId) || !isUuid(body?.turnId))) {
      return NextResponse.json({ success: false, message: "Valid conversationId and turnId required for saved chats" }, { status: 400 });
    }

    // The active transcript is authoritative when supplied. If an older client omits it, a saved
    // conversation ID loads its own messages; history is never inferred from a repo-wide singleton.
    const clientSentHistory = Array.isArray(body?.history);
    let history = sanitizeHistory(body?.history);
    if (!clientSentHistory && isUuid(body?.conversationId)) {
      try {
        const conversation = await getSavedConversation(user.id, projectId, body.conversationId);
        history = sanitizeHistory(conversation?.messages);
      } catch (error) {
        console.error("Could not load the requested conversation; answering without saved context", error);
      }
    }

    let upstream: Response;
    try {
      upstream = await fetch(`${serverEnv.BACKEND_URL}/api/rag/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ projectId, question, history }),
      });
    } catch {
      return NextResponse.json({ success: false, message: "Could not reach RAG service" }, { status: 502 });
    }

    const payload = (await upstream.json().catch(() => null)) as { answer?: string; sources?: unknown } | null;
    if (!upstream.ok) {
      return NextResponse.json(
        { success: false, message: (payload as { message?: string })?.message || "Query failed" },
        { status: upstream.status || 502 },
      );
    }

    const answer = typeof payload?.answer === "string" ? payload.answer : "";

    let persisted = false;

    if (persist) {
      try {
        const validSources = Array.isArray(payload?.sources)
          ? payload.sources.filter((source): source is ConversationSource => {
              if (!source || typeof source !== "object") return false;
              const value = source as Record<string, unknown>;
              return typeof value.file_path === "string" && typeof value.score === "number" && Number.isFinite(value.score);
            }).slice(0, 100)
          : [];
        persisted = await appendConversationTurn(
          user.id,
          projectId,
          body!.conversationId!,
          body!.turnId!,
          question.slice(0, MAX_MESSAGE_CHARS),
          answer.slice(0, MAX_MESSAGE_CHARS),
          validSources,
        );
      } catch (error) {
        // The answer remains useful if persistence is temporarily unavailable; the client reports
        // the save failure and keeps its transcript in session memory for an explicit Save retry.
        console.error("Could not persist saved AI conversation turn", error);
      }
    }

    return NextResponse.json({ success: true, answer: payload?.answer, sources: payload?.sources, persisted });
  } catch (error) {
    return serverError(error);
  }
}
