const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
});

async function initSchema() {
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
}

module.exports = { pool, initSchema };
