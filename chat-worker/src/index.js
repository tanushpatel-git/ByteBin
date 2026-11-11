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
const http = require("node:http");
const { createMetrics } = require("../../monitoring/node/metrics");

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
const metrics = createMetrics("chat-worker");
let databaseReady = false;
metrics.setGauge("bytebin_postgres_database_ready", "Whether the chat worker has initialized its PostgreSQL schema.", 0);
const metricsServer = http.createServer((req, res) => {
  if (req.url === "/metrics") return metrics.handleRequest(req, res);
  if (req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ success: true, service: "chat-worker", status: "alive" }));
  }
  if (req.url === "/readyz") {
    res.writeHead(databaseReady ? 200 : 503, { "content-type": "application/json" });
    return res.end(JSON.stringify({ success: databaseReady, service: "chat-worker", status: databaseReady ? "ready" : "waiting-for-database" }));
  }
  res.writeHead(404);
  res.end("Not found\n");
});
metricsServer.listen(Number(process.env.METRICS_PORT || 8013), "0.0.0.0", () => {
  console.log(`chat-worker: metrics listening on ${process.env.METRICS_PORT || 8013}`);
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
  await pool.query(`
    CREATE TABLE IF NOT EXISTS assistant_chat_history (
      user_id    uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
      messages   jsonb       NOT NULL,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS assistant_chat_history_expires_at_idx ON assistant_chat_history (expires_at)");
  await pool.query("ALTER TABLE assistant_chat_history ADD COLUMN IF NOT EXISTS migrated_to_conversations boolean NOT NULL DEFAULT false");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS assistant_conversations (
      id         uuid PRIMARY KEY,
      user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      title      text        NOT NULL,
      messages   jsonb       NOT NULL,
      summary    text        NOT NULL DEFAULT '',
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS assistant_conversations_user_updated_idx ON assistant_conversations (user_id, updated_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS assistant_conversations_expires_at_idx ON assistant_conversations (expires_at)");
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

async function upsertAssistantThread(userId, conversationId, messages, summary) {
  const title = messages.find((message) => message.role === "user")?.content.slice(0, 80) || "Tlux conversation";
  await pool.query(
    `INSERT INTO assistant_conversations (id, user_id, title, messages, summary, expires_at)
     VALUES ($1, $2, $3, $4::jsonb, $5, now() + make_interval(secs => $6))
     ON CONFLICT (id)
     DO UPDATE SET title = EXCLUDED.title, messages = EXCLUDED.messages, summary = EXCLUDED.summary,
                   expires_at = EXCLUDED.expires_at, updated_at = now()
     WHERE assistant_conversations.user_id = EXCLUDED.user_id`,
    [conversationId, userId, title, JSON.stringify(messages), summary, CHAT_HISTORY_TTL_SECONDS],
  );
}

async function deleteAssistantThread(userId, conversationId) {
  await pool.query("DELETE FROM assistant_conversations WHERE user_id = $1 AND id = $2", [userId, conversationId]);
}

/** Postgres has no TTL index, so expired conversations are swept here (hourly, like the API's sweep on save). */
function pruneExpired() {
  pool.query("DELETE FROM chat_history WHERE expires_at < now()").catch((error) => {
    console.error("chat-worker: prune failed", error);
  });
  pool.query("DELETE FROM assistant_chat_history WHERE expires_at < now()").catch((error) => {
    console.error("chat-worker: assistant history prune failed", error);
  });
  pool.query("DELETE FROM assistant_conversations WHERE expires_at < now()").catch((error) => {
    console.error("chat-worker: conversation prune failed", error);
  });
}

async function persist(event) {
  const { userId, projectId } = event;
  const assistant = event.kind === "assistant";
  if (typeof userId !== "string" || !UUID.test(userId)) throw new Error("event.userId is not a uuid");
  if (!assistant && (typeof projectId !== "string" || !UUID.test(projectId))) throw new Error("event.projectId is not a uuid");

  if (assistant) {
    if (typeof event.conversationId !== "string" || !UUID.test(event.conversationId)) throw new Error("event.conversationId is not a uuid");
    if (event.operation === "delete") {
      await deleteAssistantThread(userId, event.conversationId);
      return;
    }
    if (event.summary !== undefined && typeof event.summary !== "string") throw new Error("event.summary is invalid");
  }

  const messages = sanitize(event.messages);
  if (messages.length === 0) return;

  // A transient DB blip must not drop the turn: retry in place, because the offset commits
  // regardless once this handler returns. After that the browser-side mirror still has the thread.
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      if (assistant) await upsertAssistantThread(userId, event.conversationId, messages, (event.summary || "").slice(0, 12000));
      else await upsertThread(userId, projectId, messages);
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

async function ensureTopic(kafka) {
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [{ topic: TOPIC, numPartitions: 1, replicationFactor: 1 }],
      waitForLeaders: true,
    });
  } finally {
    await admin.disconnect();
  }
}

function kafkaSecurityOptions() {
  const sslEnabled = process.env.KAFKA_SSL === "true";
  const mechanism = (process.env.KAFKA_SASL_MECHANISM || "").trim().toLowerCase();
  if (!mechanism) return sslEnabled ? { ssl: true } : {};

  if (!["plain", "scram-sha-256", "scram-sha-512"].includes(mechanism)) {
    throw new Error("KAFKA_SASL_MECHANISM must be plain, scram-sha-256, or scram-sha-512");
  }

  const username = process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD;
  if (!username || !password) throw new Error("KAFKA_USERNAME and KAFKA_PASSWORD are required when SASL is enabled");

  // SASL credentials must never travel without TLS.
  return { ssl: true, sasl: { mechanism, username, password } };
}

async function main() {
  await initSchemaWithRetry();
  databaseReady = true;
  metrics.setGauge("bytebin_postgres_database_ready", "Whether the chat worker has initialized its PostgreSQL schema.", 1);
  pruneExpired();
  setInterval(pruneExpired, 60 * 60 * 1000);

  const brokers = (process.env.KAFKA_BROKERS || "localhost:9092")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const kafka = new Kafka({
    clientId: "bytebin-chat-worker",
    brokers,
    ...kafkaSecurityOptions(),
    logLevel: logLevel.NOTHING,
    connectionTimeout: 5000,
    retry: { retries: 8 },
  });

  await ensureTopic(kafka);

  const consumer = kafka.consumer({ groupId: GROUP });
  await consumer.connect();
  // Earliest only decides where a group starts the *first* time; afterwards the committed offset
  // resumes, so this just captures what the API produced while the worker was down.
  await consumer.subscribe({ topic: TOPIC, fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ message }) => {
      if (!message.value) return;

      let event;
      try {
        event = JSON.parse(message.value.toString("utf8"));
      } catch {
        console.error("chat-worker: skipping unparseable event");
        return;
      }

      try {
        const startedAt = process.hrtime.bigint();
        await persist(event);
        metrics.counter("bytebin_chat_worker_messages_processed_total", "Kafka chat-history events processed successfully.");
        metrics.observe("bytebin_chat_worker_persist_duration_seconds", "Time spent validating and persisting chat-history events.", Number(process.hrtime.bigint() - startedAt) / 1e9);
      } catch (error) {
        // Malformed event (bad uuid/shape): log and move on rather than wedging the partition.
        metrics.counter("bytebin_chat_worker_messages_failed_total", "Kafka chat-history events rejected or failed.");
        console.error("chat-worker: event rejected", error.message);
      }
    },
  });

  console.log(`chat-worker: consuming "${TOPIC}" from ${brokers.join(",")}`);

  const shutdown = async () => {
    databaseReady = false;
    metricsServer.close();
    await consumer.disconnect().catch(() => {});
    await pool.end().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("chat-worker: fatal", error);
  process.exit(1);
});
