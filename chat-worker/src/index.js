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

/**
 * The table is declared in the client's SCHEMA_STATEMENTS too (both are idempotent); creating it
 * here lets the worker own its own readiness instead of assuming the API has booted. The FKs to
 * `users`/`projects` need those tables to exist first, which on a fresh database only the client's
 * migration creates — hence the retry loop rather than a hard failure.
 */
async function initSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_history (
      user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      project_id uuid        NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
      messages   jsonb       NOT NULL,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, project_id)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS chat_history_expires_at_idx ON chat_history (expires_at)");
}

async function initSchemaWithRetry() {
  for (;;) {
    try {
      await initSchema();
      return;
    } catch (error) {
      console.error("chat-worker: schema not ready yet, retrying in 10s —", error.message);
      await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
  }
}

async function upsertThread(userId, projectId, messages) {
  await pool.query(
    `INSERT INTO chat_history (user_id, project_id, messages, expires_at)
     VALUES ($1, $2, $3::jsonb, now() + make_interval(secs => $4))
     ON CONFLICT (user_id, project_id)
     DO UPDATE SET messages   = EXCLUDED.messages,
                   expires_at = EXCLUDED.expires_at,
                   updated_at = now()`,
    [userId, projectId, JSON.stringify(messages), CHAT_HISTORY_TTL_SECONDS],
  );
}

/** Postgres has no TTL index, so expired conversations are swept here (hourly, like the API's sweep on save). */
function pruneExpired() {
  pool.query("DELETE FROM chat_history WHERE expires_at < now()").catch((error) => {
    console.error("chat-worker: prune failed", error);
  });
}

async function persist(event) {
  const { userId, projectId } = event;
  if (typeof userId !== "string" || !UUID.test(userId)) throw new Error("event.userId is not a uuid");
  if (typeof projectId !== "string" || !UUID.test(projectId)) throw new Error("event.projectId is not a uuid");

  const messages = sanitize(event.messages);
  if (messages.length === 0) return;

  // A transient DB blip must not drop the turn: retry in place, because the offset commits
  // regardless once this handler returns. After that the browser-side mirror still has the thread.
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await upsertThread(userId, projectId, messages);
      return;
    } catch (error) {
      // The account or repo was deleted while this event was in flight — nothing left to save.
      if (error && (error.code === "23503" || error.code === "22P02")) {
        console.warn(`chat-worker: dropping event for ${projectId} — ${error.code}`);
        return;
      }
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
  console.error("chat-worker: giving up on this event after 3 attempts", lastError);
}
