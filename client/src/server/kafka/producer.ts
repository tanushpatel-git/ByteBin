import "server-only";

import { Kafka, logLevel, type Producer, type SASLOptions } from "kafkajs";
import { serverEnv } from "@/lib/env";
import { type ChatMessage } from "@/server/db/chat-history.repository";

/**
 * The hand-off half of chat history: when history is ON, the query API does not touch the
 * `chat_history` table — it produces the full thread to this topic and answers immediately, so the
 * only thing on the request's critical path is the model call. `chat-worker` consumes the topic and
 * performs the Postgres write. When history is OFF nothing is produced at all, which is exactly the
 * "don't save anything" requirement.
 *
 * Each message carries the whole conversation for one (user, repo) and is keyed by that pair, so a
 * single-partition topic replays in produce order and the consumer's upserts can never apply an
 * older snapshot over a newer one — even after a worker restart re-delivers what it missed.
 */

/** Topic the API produces to; `chat-worker/` owns the consumer group. */
export const CHAT_HISTORY_TOPIC = "chat.history";

export type ChatHistoryEvent = {
  userId: string;
  projectId?: string;
  kind?: "repo" | "assistant";
  operation?: "save" | "delete";
  conversationId?: string;
  summary?: string;
  messages: ChatMessage[];
};

type KafkaCache = {
  /** Memoised connect (including the one-off topic creation), so requests share one connection. */
  producer: Promise<Producer> | null;
};

declare global {
  var kafkaCache: KafkaCache | undefined;
}

/**
 * Next.js dev reloads modules on every edit; stashing the promise on `global` keeps one connection
 * instead of leaking one per reload (same reasoning as the Postgres pool cache).
 */
const cached: KafkaCache = global.kafkaCache ?? { producer: null };

if (!global.kafkaCache) {
  global.kafkaCache = cached;
}

/** Bounded so a stopped broker costs the request one `false`, never a stalled response. */
const PUBLISH_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms = PUBLISH_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Kafka did not answer within ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function kafkaSecurityOptions(): {
  ssl?: boolean;
  sasl?: SASLOptions;
} {
  const sslEnabled = process.env.KAFKA_SSL === "true";
  const mechanism = process.env.KAFKA_SASL_MECHANISM?.trim().toLowerCase();
  if (!mechanism) return sslEnabled ? { ssl: true } : {};

  const username = process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD;
  if (!username || !password) throw new Error("KAFKA_USERNAME and KAFKA_PASSWORD are required when SASL is enabled");

  // SASL credentials must never travel without TLS.
  if (mechanism === "plain") return { ssl: true, sasl: { mechanism: "plain", username, password } };
  if (mechanism === "scram-sha-256") return { ssl: true, sasl: { mechanism: "scram-sha-256", username, password } };
  if (mechanism === "scram-sha-512") return { ssl: true, sasl: { mechanism: "scram-sha-512", username, password } };
  throw new Error("KAFKA_SASL_MECHANISM must be plain, scram-sha-256, or scram-sha-512");
}

/** Creates the topic if it is missing (idempotent), so the API does not depend on the worker having booted. */
async function ensureTopic(kafka: Kafka): Promise<void> {
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [{ topic: CHAT_HISTORY_TOPIC, numPartitions: 1, replicationFactor: 1 }],
      waitForLeaders: true,
    });
  } finally {
    await admin.disconnect();
  }
}

async function connectProducer(): Promise<Producer> {
  const brokers = serverEnv.KAFKA_BROKERS.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const kafka = new Kafka({
    clientId: "bytebin-api",
    brokers,
    ...kafkaSecurityOptions(),
    logLevel: logLevel.NOTHING,
    connectionTimeout: 2000,
    requestTimeout: 4000,
  });

  const producer = kafka.producer();
  await producer.connect();
  await ensureTopic(kafka);
  return producer;
}

function getProducer(): Promise<Producer> {
  if (!cached.producer) {
    cached.producer = connectProducer();
    // A failed attempt must not be memoised forever — the next question retries the connection.
    cached.producer.catch(() => {
      cached.producer = null;
    });
  }
  return cached.producer;
}

/**
 * Queues the conversation for the consumer to persist. Resolves `true` only once the broker has
 * acknowledged the record; `false` (broker down, timeout) is reported to the user as "not saved on
 * the server" while the browser-side mirror keeps the thread restorable.
 */
export async function publishChatHistorySave(event: ChatHistoryEvent): Promise<boolean> {
  if (event.messages.length === 0 && event.operation !== "delete") return true;

  try {
    const producer = await withTimeout(getProducer());
    await withTimeout(
      producer.send({
        topic: CHAT_HISTORY_TOPIC,
        acks: 1,
        messages: [
          {
            // Same conversation ⇒ same partition ⇒ produce order is the order the upserts apply in.
            key: event.kind === "assistant"
              ? `${event.userId}:tlux:${event.conversationId}`
              : `${event.userId}:${event.projectId}`,
            value: JSON.stringify({ ...event, savedAt: new Date().toISOString() }),
          },
        ],
      }),
    );
    return true;
  } catch (error) {
    console.error("Kafka publish failed — this exchange was not queued for chat history", error);
    return false;
  }
}
