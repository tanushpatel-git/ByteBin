const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
  max: 4,
});
let schemaPromise = null

async function ensureCommitEmbeddingSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS commit_embeddings (
      repo TEXT NOT NULL,
      sha TEXT NOT NULL,
      model TEXT NOT NULL,
      embedding JSONB NOT NULL,
      embedded_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (repo, sha)
    );
    CREATE INDEX IF NOT EXISTS idx_commit_embeddings_repo ON commit_embeddings(repo);
  `);
}

async function initSchema() {
  if (schemaPromise) return schemaPromise
  schemaPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS code_embeddings (
        id SERIAL PRIMARY KEY,
        project_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        file_path TEXT NOT NULL,
        chunk_index INT NOT NULL,
        chunk_text TEXT NOT NULL,
        embedding JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_code_embeddings_project ON code_embeddings(project_id);
    `);
    await ensureCommitEmbeddingSchema();
  })().catch((error) => {
    schemaPromise = null
    throw error
  })
  return schemaPromise
}

module.exports = { pool, initSchema, ensureCommitEmbeddingSchema };
