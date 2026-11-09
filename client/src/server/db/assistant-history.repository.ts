import "server-only";

import { randomUUID } from "node:crypto";
import { query, queryOne, withTransaction } from "@/server/db/connect";
import { sanitizeHistory, type ChatMessage } from "@/server/db/chat-history.repository";

export type AssistantConversation = {
  id: string;
  title: string;
  updatedAt: string;
};

export type SavedAssistantConversation = { messages: ChatMessage[]; summary: string };

const TTL_SECONDS = 7 * 24 * 60 * 60;

/** Move the single-thread format used by the first release into the conversation list once. */
async function migrateLegacyHistory(userId: string): Promise<void> {
  await withTransaction(async (client) => {
    const legacy = await client.query<{ messages: unknown; expires_at: Date | string }>(
      `UPDATE assistant_chat_history SET migrated_to_conversations = true
        WHERE user_id = $1 AND migrated_to_conversations = false AND expires_at > now()
        RETURNING messages, expires_at`,
      [userId],
    );
    const row = legacy.rows[0];
    if (!row) return;

    const messages = sanitizeHistory(row.messages);
    if (!messages.length) return;
    const id = randomUUID();
    const title = messages.find((message) => message.role === "user")?.content.slice(0, 80) || "Tlux conversation";
    await client.query(
      `INSERT INTO assistant_conversations (id, user_id, title, messages, expires_at)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       ON CONFLICT (id) DO NOTHING`,
      [id, userId, title, JSON.stringify(messages), row.expires_at],
    );
  });
}

export async function listAssistantConversations(userId: string): Promise<AssistantConversation[]> {
  await migrateLegacyHistory(userId);
  const result = await query<{
    id: string;
    title: string;
    updated_at: Date | string;
  }>(
    `SELECT id, title, updated_at FROM assistant_conversations
      WHERE user_id = $1 AND expires_at > now()
      ORDER BY updated_at DESC LIMIT 50`,
    [userId],
  );
  return result.rows.map((row) => ({ id: row.id, title: row.title, updatedAt: new Date(row.updated_at).toISOString() }));
}

export async function loadAssistantConversation(userId: string, conversationId: string): Promise<SavedAssistantConversation | null> {
  const row = await queryOne<{ messages: unknown; summary: string }>(
    `SELECT messages, summary FROM assistant_conversations
      WHERE user_id = $1 AND id = $2 AND expires_at > now()`,
    [userId, conversationId],
  );
  return row ? { messages: sanitizeHistory(row.messages), summary: row.summary || "" } : null;
}

export async function publishAssistantConversationSave(
  userId: string,
  conversationId: string,
  messages: ChatMessage[],
  summary: string,
): Promise<boolean> {
  const { publishChatHistorySave } = await import("@/server/kafka/producer");
  return publishChatHistorySave({ userId, kind: "assistant", operation: "save", conversationId, messages, summary });
}

export async function publishAssistantConversationDelete(userId: string, conversationId: string): Promise<boolean> {
  const { publishChatHistorySave } = await import("@/server/kafka/producer");
  return publishChatHistorySave({ userId, kind: "assistant", operation: "delete", conversationId, messages: [] });
}

export { TTL_SECONDS as ASSISTANT_HISTORY_TTL_SECONDS };
