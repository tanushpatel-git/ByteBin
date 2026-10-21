/**
 * Chat-history consumer.
 *
 * The query API answers the user and produces the whole thread to `chat.history` (only while the
 * history toggle is ON); this worker is the process that actually writes Postgres. Keeping the
 * write off the request path is what makes asking a question as fast as the model call, and the
 * single-partition topic means each conversation's snapshots arrive in produce order, so the
 * upsert below can never put an older thread back over a newer one.
 *
 * Every event is a full snapshot keyed by (user, repo), which makes redelivery harmless: a crash
 * after the write but before the offset commits simply applies the same row again.
 */

// Load env before anything reads it — same "config first" order as llms-service.
require("dotenv").config({ quiet: true });

const { Kafka, logLevel } = require("kafkajs");
const { Pool } = require("pg");

const TOPIC = "chat.history";
const GROUP = "bytebin-chat-history";

/** Mirrors the API's sanitizer — the queue is a trust boundary, so nothing is persisted unvalidated. */
const MAX_HISTORY_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 8000;
const CHAT_HISTORY_TTL_SECONDS = 7 * 24 * 60 * 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
});

function sanitize(input) {
  if (!Array.isArray(input)) return [];

  const turns = [];
  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue;
    const { role, content } = entry;
    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;
    const text = content.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!text) continue;
    turns.push({ role, content: text });
  }
  return turns.slice(-MAX_HISTORY_MESSAGES);
}
