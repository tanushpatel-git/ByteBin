import "server-only";

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { serverEnv } from "@/lib/env";
import { SCHEMA_STATEMENTS } from "@/server/db/schema";

interface PoolCache {
  pool: Pool | null;
  migrated: Promise<void> | null;
}

declare global {
  var pgCache: PoolCache | undefined;
}

/**
 * Next.js dev reloads modules on every edit. Without stashing the pool on `global` each reload would
 * open a fresh set of sockets until Postgres refuses them, so the same instance is reused and only
 * the migration promise is reset.
 */
const cached: PoolCache = global.pgCache ?? { pool: null, migrated: null };

if (!global.pgCache) {
  global.pgCache = cached;
}

function createPool(): Pool {
  return new Pool({
    connectionString: serverEnv.DATABASE_URL,
    // Serverless functions are short-lived; an idle socket outliving its invocation is pure waste.
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    max: 10,
  });
}

async function migrate(pool: Pool): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    for (const statement of SCHEMA_STATEMENTS) await client.query(statement);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Returns a ready pool, creating and migrating it on first use. Safe to await on every call — the
 * pool and the migration are each memoised, and concurrent callers share the same promise.
 */
export async function connectDb(): Promise<Pool> {
  if (!cached.pool) {
    cached.pool = createPool();
    cached.pool.on("error", (error) => console.error("Unexpected Postgres pool error", error));
  }

  if (!cached.migrated) {
    cached.migrated = migrate(cached.pool).catch((error) => {
      // Let the next request retry rather than caching a failed migration for the process lifetime.
      cached.migrated = null;
      throw error;
    });
  }

  await cached.migrated;
  return cached.pool;
}

/** Single-statement helper. Every parameter is bound, so no value is ever string-interpolated. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<QueryResult<T>> {
  const pool = await connectDb();
  return (await pool.query<T>(text, values)) as QueryResult<T>;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []): Promise<T | null> {
  const result = await query<T>(text, values);
  return result.rows[0] ?? null;
}

/**
 * Runs `work` inside a transaction, rolling back on any throw. Needed wherever a read decides what
 * to write — the refresh-token rotation lock and the sign-up uniqueness check both depend on it.
 */
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = await connectDb();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export default connectDb;
