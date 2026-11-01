import "server-only";

import { randomUUID } from "node:crypto";
import { query, queryOne, withTransaction } from "@/server/db/connect";

export type ConversationRole = "user" | "assistant";

export type ConversationSource = { file_path: string; score: number };

export type ConversationMessage = {
  role: ConversationRole;
  content: string;
  sources?: ConversationSource[];
};

export type SavedConversationSummary = {
  id: string;
  project_id: string;
  title: string;
  created_at: Date;
  updated_at: Date;
};

export type SavedConversation = SavedConversationSummary & {
  messages: ConversationMessage[];
};

export const MAX_CONVERSATION_MESSAGES = 1000;
export const MAX_CONVERSATION_MESSAGE_CHARS = 32_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** A title is a short preview of the first user turn; callers may provide an explicit rename. */
export function titleFromMessages(messages: ConversationMessage[]): string {
  const first = messages.find((message) => message.role === "user")?.content.trim();
  if (!first) return "New conversation";
  const line = first.split(/\r?\n/, 1)[0].trim();
  return line.slice(0, 80) || "New conversation";
}

/** Validates saved transcripts without silently dropping or truncating messages. */
export function validateConversationMessages(input: unknown): ConversationMessage[] | null {
  if (!Array.isArray(input) || input.length > MAX_CONVERSATION_MESSAGES) return null;
  const result: ConversationMessage[] = [];

  for (const value of input) {
    if (!value || typeof value !== "object") return null;
    const item = value as Record<string, unknown>;
    if ((item.role !== "user" && item.role !== "assistant") || typeof item.content !== "string") return null;
    if (!item.content.trim() || item.content.length > MAX_CONVERSATION_MESSAGE_CHARS) return null;

    let sources: ConversationSource[] | undefined;
    if (item.sources !== undefined) {
      if (!Array.isArray(item.sources) || item.sources.length > 100) return null;
      const parsed: ConversationSource[] = [];
      for (const source of item.sources) {
        if (!source || typeof source !== "object") return null;
        const candidate = source as Record<string, unknown>;
        if (typeof candidate.file_path !== "string" || candidate.file_path.length > 1000) return null;
        if (typeof candidate.score !== "number" || !Number.isFinite(candidate.score)) return null;
        parsed.push({ file_path: candidate.file_path, score: candidate.score });
      }
      sources = parsed;
    }

    result.push({ role: item.role, content: item.content, ...(sources ? { sources } : {}) });
  }

  return result;
}

export async function listSavedConversations(userId: string, projectId: string): Promise<SavedConversationSummary[]> {
  const result = await query<SavedConversationSummary>(
    `SELECT id, project_id, title, created_at, updated_at
       FROM conversations
      WHERE user_id = $1 AND project_id = $2
      ORDER BY updated_at DESC, created_at DESC`,
    [userId, projectId],
  );
  return result.rows;
}

export async function getSavedConversation(userId: string, projectId: string, conversationId: string): Promise<SavedConversation | null> {
  const row = await queryOne<SavedConversationSummary>(
    `SELECT id, project_id, title, created_at, updated_at
       FROM conversations
      WHERE id = $1 AND user_id = $2 AND project_id = $3`,
    [conversationId, userId, projectId],
  );
  if (!row) return null;

  const result = await query<ConversationMessage>(
    `SELECT role, content, sources
       FROM conversation_messages
      WHERE conversation_id = $1
      ORDER BY sequence ASC`,
    [conversationId],
  );

  return { ...row, messages: result.rows.map((message) => ({
    role: message.role,
    content: message.content,
    ...(message.sources?.length ? { sources: message.sources } : {}),
  })) };
}

/** Saves a temporary transcript atomically; retrying the same conversation ID cannot duplicate it. */
export async function saveConversation(
  userId: string,
  projectId: string,
  conversationId: string,
  title: string,
  messages: ConversationMessage[],
): Promise<SavedConversationSummary | null> {
  return withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO conversations (id, user_id, project_id, title)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [conversationId, userId, projectId, title],
    );

    const conversation = await client.query<SavedConversationSummary>(
      `SELECT id, project_id, title, created_at, updated_at
         FROM conversations
        WHERE id = $1 AND user_id = $2 AND project_id = $3
        FOR UPDATE`,
      [conversationId, userId, projectId],
    );
    if (!conversation.rows[0]) return null;

    // A rapid duplicate Save sees the existing row and returns it without replacing or duplicating
    // its transcript. Unsave removes the row, so saving it again creates a fresh saved record.
    if (inserted.rowCount === 1) {
      for (const [index, message] of messages.entries()) {
        await client.query(
          `INSERT INTO conversation_messages (conversation_id, sequence, role, content, sources)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [conversationId, index + 1, message.role, message.content, JSON.stringify(message.sources ?? [])],
        );
      }
    }

    return conversation.rows[0];
  });
}

/** Appends one completed AI exchange under a conversation-row lock. A turn ID makes retries idempotent. */
export async function appendConversationTurn(
  userId: string,
  projectId: string,
  conversationId: string,
  turnId: string,
  question: string,
  answer: string,
  sources: ConversationSource[] = [],
): Promise<boolean> {
  return withTransaction(async (client) => {
    const title = titleFromMessages([{ role: "user", content: question }]);
    await client.query(
      `INSERT INTO conversations (id, user_id, project_id, title)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [conversationId, userId, projectId, title],
    );

    const conversation = await client.query<{ id: string; title: string }>(
      `SELECT id, title FROM conversations
        WHERE id = $1 AND user_id = $2 AND project_id = $3
        FOR UPDATE`,
      [conversationId, userId, projectId],
    );
    if (!conversation.rows[0]) return false;

    const sequenceResult = await client.query<{ next_sequence: number }>(
      `SELECT COALESCE(MAX(sequence), 0)::integer + 1 AS next_sequence
         FROM conversation_messages
        WHERE conversation_id = $1`,
      [conversationId],
    );
    const firstSequence = sequenceResult.rows[0].next_sequence;

    await client.query(
      `INSERT INTO conversation_messages (conversation_id, sequence, turn_id, role, content, sources)
       VALUES ($1, $2, $3, 'user', $4, '[]'::jsonb),
              ($1, $5, $3, 'assistant', $6, $7::jsonb)
       ON CONFLICT (conversation_id, turn_id, role) WHERE turn_id IS NOT NULL DO NOTHING`,
      [conversationId, firstSequence, turnId, question, firstSequence + 1, answer, JSON.stringify(sources)],
    );

    await client.query("UPDATE conversations SET updated_at = now() WHERE id = $1", [conversationId]);
    return true;
  });
}

export async function renameConversation(userId: string, projectId: string, conversationId: string, title: string): Promise<boolean> {
  const result = await query(
    `UPDATE conversations
        SET title = $4, updated_at = now()
      WHERE id = $1 AND user_id = $2 AND project_id = $3`,
    [conversationId, userId, projectId, title],
  );
  return result.rowCount === 1;
}

/** Both Unsave and Delete remove only this owned row; the caller decides whether to retain its local copy. */
export async function removeSavedConversation(userId: string, projectId: string, conversationId: string): Promise<boolean> {
  return withTransaction(async (client) => {
    const result = await client.query(
      `DELETE FROM conversations WHERE id = $1 AND user_id = $2 AND project_id = $3`,
      [conversationId, userId, projectId],
    );
    return result.rowCount === 1;
  });
}

export function newConversationId(): string {
  return randomUUID();
}

