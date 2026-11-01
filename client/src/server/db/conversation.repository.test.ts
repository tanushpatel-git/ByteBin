import { beforeEach, describe, expect, it, vi } from "vitest";
import { appendConversationTurn, removeSavedConversation, saveConversation, titleFromMessages, validateConversationMessages, type ConversationMessage } from "./conversation.repository";
import { withTransaction } from "@/server/db/connect";

vi.mock("@/server/db/connect", () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
  withTransaction: vi.fn(),
}));

const transactionMock = vi.mocked(withTransaction);

const owner = "a8dcf122-4351-40f5-a7c4-7d507ce86010";
const project = "e7ca5521-687e-4cb0-a7a1-496ab6127f80";
const conversationId = "f36d0942-4c4e-49e8-8166-93f9f503b35a";
const turnId = "676d1c0d-02f9-4c5b-b9c4-60f1d52b45bc";

function createTransactionClient(results: Array<{ rows?: unknown[]; rowCount?: number }> = []) {
  let index = 0;
  return {
    query: vi.fn(async (..._args: unknown[]) => results[index++] ?? { rows: [], rowCount: 1 }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("conversation transcript validation", () => {
  it("keeps the complete ordered transcript and message sources", () => {
    const transcript: ConversationMessage[] = [
      { role: "user", content: "first" },
      { role: "assistant", content: "answer", sources: [{ file_path: "src/app.ts", score: 0.93 }] },
      { role: "user", content: "follow up" },
    ];
    expect(validateConversationMessages(transcript)).toEqual(transcript);
    expect(titleFromMessages(transcript)).toBe("first");
  });

  it("rejects invalid entries instead of silently dropping or truncating them", () => {
    expect(validateConversationMessages([{ role: "system", content: "not allowed" }])).toBeNull();
    expect(validateConversationMessages([{ role: "user", content: " " }])).toBeNull();
    expect(validateConversationMessages([{ role: "user", content: "x".repeat(32_001) }])).toBeNull();
    expect(validateConversationMessages("not a transcript")).toBeNull();
  });
});

describe("saveConversation", () => {
  it("creates one saved conversation and inserts every message in transcript order in one transaction", async () => {
    const row = { id: conversationId, project_id: project, title: "first", created_at: new Date(), updated_at: new Date() };
    const client = createTransactionClient([{ rowCount: 1 }, { rows: [row], rowCount: 1 }, { rowCount: 1 }, { rowCount: 1 }]);
    transactionMock.mockImplementation(async (work) => work(client as never));

    const saved = await saveConversation(owner, project, conversationId, "first", [
      { role: "user", content: "first" },
      { role: "assistant", content: "response" },
    ]);

    expect(saved).toEqual(row);
    expect(transactionMock).toHaveBeenCalledOnce();
    const inserts = client.query.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO conversation_messages"));
    expect(inserts.map(([, values]) => values)).toEqual([
      [conversationId, 1, "user", "first", "[]"],
      [conversationId, 2, "assistant", "response", "[]"],
    ]);
  });

  it("makes rapid duplicate Save requests idempotent without duplicating messages", async () => {
    const row = { id: conversationId, project_id: project, title: "first", created_at: new Date(), updated_at: new Date() };
    const client = createTransactionClient([{ rowCount: 0 }, { rows: [row], rowCount: 1 }]);
    transactionMock.mockImplementation(async (work) => work(client as never));

    await saveConversation(owner, project, conversationId, "first", [{ role: "user", content: "first" }]);

    expect(client.query).toHaveBeenCalledTimes(2);
    expect(client.query.mock.calls[0][0]).toContain("ON CONFLICT (id) DO NOTHING");
  });

  it("does not save a conversation ID owned by another user or repo", async () => {
    const client = createTransactionClient([{ rowCount: 0 }, { rows: [], rowCount: 0 }]);
    transactionMock.mockImplementation(async (work) => work(client as never));

    await expect(saveConversation(owner, project, conversationId, "first", [])).resolves.toBeNull();
    expect(client.query).toHaveBeenCalledTimes(2);
    expect(client.query.mock.calls[1][1]).toEqual([conversationId, owner, project]);
  });

  it("lets the transaction wrapper roll back a failed message insert", async () => {
    const error = new Error("simulated write failure");
    const client = { query: vi.fn().mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rows: [{ id: conversationId }], rowCount: 1 }).mockRejectedValueOnce(error) };
    transactionMock.mockImplementation(async (work) => {
      try {
        return await work(client as never);
      } catch (caught) {
        throw caught;
      }
    });

    await expect(saveConversation(owner, project, conversationId, "first", [{ role: "user", content: "first" }])).rejects.toBe(error);
    expect(transactionMock).toHaveBeenCalledOnce();
  });
});

describe("appendConversationTurn and removal", () => {
  it("locks the owned conversation and appends a user/assistant pair with an idempotency key", async () => {
    const client = createTransactionClient([
      { rowCount: 1 },
      { rows: [{ id: conversationId, title: "first" }], rowCount: 1 },
      { rows: [{ next_sequence: 5 }], rowCount: 1 },
      { rowCount: 2 },
      { rowCount: 1 },
    ]);
    transactionMock.mockImplementation(async (work) => work(client as never));

    await expect(appendConversationTurn(owner, project, conversationId, turnId, "second", "answer", [])).resolves.toBe(true);
    expect(client.query.mock.calls[1][0]).toContain("FOR UPDATE");
    expect(client.query.mock.calls[3][0]).toContain("ON CONFLICT (conversation_id, turn_id, role)");
    expect(client.query.mock.calls[3][1]).toEqual([conversationId, 5, turnId, "second", 6, "answer", "[]"]);
  });

  it("scopes unsave/delete to exactly one owner and repository", async () => {
    const client = createTransactionClient([{ rowCount: 1 }]);
    transactionMock.mockImplementation(async (work) => work(client as never));
    await expect(removeSavedConversation(owner, project, conversationId)).resolves.toBe(true);
    expect(client.query.mock.calls[0][0]).toContain("WHERE id = $1 AND user_id = $2 AND project_id = $3");
    expect(client.query.mock.calls[0][1]).toEqual([conversationId, owner, project]);
  });
});
