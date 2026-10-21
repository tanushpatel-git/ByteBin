import "server-only";

import { query, queryOne } from "@/server/db/connect";

/**
 * The saved AI conversation for one repo, in Postgres rather than the shared cache: history is user
 * data, it outlives any cache entry (7 days), and it has to survive a cache outage — the query API
 * produces each exchange to the `chat.history` Kafka topic and `chat-worker` performs the write, so
 * asking a question never waits on this table. Reads here are the other half of that split: the
 * conversation is needed *before* the model is called, so loading stays a direct query.
 */

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

/** Conversations expire on their own, so even an unclosed toggle cannot keep data forever. */
export const CHAT_HISTORY_TTL_SECONDS = 7 * 24 * 60 * 60;

/** The most turns kept per conversation — the newest ones, since older ones matter least. */
export const MAX_HISTORY_MESSAGES = 40;

/**
 * Cap on a single message's text. 8,000 chars keeps a worst-case conversation (40 turns) well under
 * a megabyte — small enough for one jsonb value, generous enough that a full answer is not clipped.
 */
export const MAX_MESSAGE_CHARS = 8000;

/**
 * Normalizes whatever the caller (or the queue) sent into clean chat turns: only the two known
 * roles, only string content, trimmed, length-capped, and limited to the newest
 * {@link MAX_HISTORY_MESSAGES}. Anything unrecognized is dropped rather than passed through.
 */
export function sanitizeHistory(input: unknown): ChatMessage[] {
  if (!Array.isArray(input)) return [];

  const messages: ChatMessage[] = [];

  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue;

    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;

    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;

    const text = content.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!text) continue;

    messages.push({ role, content: text });
  }

  // The newest turns are the ones that carry the conversation, so those are the ones kept.
  return messages.slice(-MAX_HISTORY_MESSAGES);
}

/** The stored conversation for one repo, or an empty history on a miss (or once it has expired). */
export async function loadChatHistory(userId: string, projectId: string): Promise<ChatMessage[]> {
  const row = await queryOne<{ messages: unknown }>(
    `SELECT messages FROM chat_history
      WHERE user_id = $1 AND project_id = $2 AND expires_at > now()`,
    [userId, projectId],
  );
  return sanitizeHistory(row?.messages ?? []);
}

/** Upserts the whole conversation and restarts its 7-day expiry window; an empty thread deletes the row. */
export async function saveChatHistory(userId: string, projectId: string, messages: ChatMessage[]): Promise<void> {
  const trimmed = sanitizeHistory(messages);
  if (trimmed.length === 0) {
    await clearChatHistory(userId, projectId);
    return;
  }

  await query(
    `INSERT INTO chat_history (user_id, project_id, messages, expires_at)
     VALUES ($1, $2, $3::jsonb, now() + make_interval(secs => $4))
     ON CONFLICT (user_id, project_id)
     DO UPDATE SET messages   = EXCLUDED.messages,
                   expires_at = EXCLUDED.expires_at,
                   updated_at = now()`,
    [userId, projectId, JSON.stringify(trimmed), CHAT_HISTORY_TTL_SECONDS],
  );

  void pruneExpiredChatHistory();
}

/** Forgets the conversation — what "don't store my history" and "clear chat" both end up calling. */
export async function clearChatHistory(userId: string, projectId: string): Promise<void> {
  await query("DELETE FROM chat_history WHERE user_id = $1 AND project_id = $2", [userId, projectId]);
}

/**
 * Postgres has no TTL index, so expired rows would pile up forever. Every save sweeps the ones that
 * have already lapsed — cheap, because `expires_at` is indexed and the delete touches almost nothing.
 */
export async function pruneExpiredChatHistory(): Promise<void> {
  try {
    await query("DELETE FROM chat_history WHERE expires_at < now()");
  } catch (error) {
    // Housekeeping must never be the reason a conversation fails to save.
    console.error("Failed to prune expired chat history", error);
  }
}
