const { pool, ensureCommitEmbeddingSchema } = require('../../lib/postgres');
const { commitEmbeddingText } = require('./commit-search');

const DEFAULT_BATCH_SIZE = 32;

function embeddingModel() {
  return process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
}

let schemaReady = null;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = ensureCommitEmbeddingSchema().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

function createDbStore() {
  return {
    async getMany(repo, shas, model) {
      if (shas.length === 0) return new Map();
      await ensureSchema();
      const result = await pool.query(
        'SELECT sha, embedding FROM commit_embeddings WHERE repo = $1 AND model = $2 AND sha = ANY($3::text[])',
        [repo, model, shas],
      );
      return new Map(result.rows.map((row) => [row.sha, row.embedding]));
    },

    async putMany(repo, entries, model) {
      if (entries.length === 0) return;
      await ensureSchema();
      const shas = entries.map((entry) => entry.sha);
      const embeddings = entries.map((entry) => JSON.stringify(entry.embedding));
      await pool.query(
        `INSERT INTO commit_embeddings (repo, sha, model, embedding)
         SELECT $1, data.sha, $2, data.embedding::jsonb
         FROM unnest($3::text[], $4::text[]) AS data(sha, embedding)
         ON CONFLICT (repo, sha) DO UPDATE
           SET model = EXCLUDED.model, embedding = EXCLUDED.embedding, embedded_at = NOW()`,
        [repo, model, shas, embeddings],
      );
    },
  };
}

function createMemoryStore() {
  const rows = new Map();
  const key = (repo, model, sha) => `${repo}\u0000${model}\u0000${sha}`;
  return {
    async getMany(repo, shas, model) {
      const result = new Map();
      for (const sha of shas) {
        const embedding = rows.get(key(repo, model, sha));
        if (embedding) result.set(sha, embedding);
      }
      return result;
    },
    async putMany(repo, entries, model) {
      for (const entry of entries) rows.set(key(repo, model, entry.sha), entry.embedding);
    },
    clear() {
      rows.clear();
    },
    get size() {
      return rows.size;
    },
  };
}

async function loadCommitVectors(repo, commits, options = {}) {
  const model = options.model || embeddingModel();
  const store = options.store || createDbStore();
  const embedTexts = options.embedTexts;
  const batchSize = options.batchSize || DEFAULT_BATCH_SIZE;
  const unique = [];
  const seen = new Set();
  for (const commit of commits) {
    if (seen.has(commit.sha)) continue;
    seen.add(commit.sha);
    unique.push(commit);
  }

  const stats = {
    hits: 0,
    misses: 0,
    embedded: 0,
    embeddedChars: 0,
    degraded: false,
    model,
  };

  let cached = new Map();
  try {
    cached = await store.getMany(repo, unique.map((commit) => commit.sha), model);
  } catch (error) {
    stats.degraded = true;
    console.error('commit embedding cache read failed; embedding this request', error.message);
    cached = new Map();
  }

  const vectors = new Map(cached);
  const missing = unique.filter((commit) => !vectors.has(commit.sha));
  stats.hits = unique.length - missing.length;
  stats.misses = missing.length;

  if (missing.length > 0) {
    if (typeof embedTexts !== 'function') {
      throw new Error('embedding function is not available');
    }

    for (let index = 0; index < missing.length; index += batchSize) {
      const batch = missing.slice(index, index + batchSize);
      const texts = batch.map(commitEmbeddingText);
      stats.embeddedChars += texts.reduce((total, text) => total + text.length, 0);
      const batchVectors = await embedTexts(texts);
      if (
        !Array.isArray(batchVectors)
        || batchVectors.length !== batch.length
        || batchVectors.some((vector) => !Array.isArray(vector) || vector.length === 0)
      ) {
        throw new Error(`embedding provider returned ${batchVectors?.length ?? 0} usable vectors for ${batch.length} commits`);
      }

      batch.forEach((commit, vectorIndex) => vectors.set(commit.sha, batchVectors[vectorIndex]));
      stats.embedded += batch.length;

      try {
        await store.putMany(
          repo,
          batch.map((commit, vectorIndex) => ({ sha: commit.sha, embedding: batchVectors[vectorIndex] })),
          model,
        );
      } catch (error) {
        stats.degraded = true;
        console.error('commit embedding cache write failed; the request still uses fresh vectors', error.message);
      }
    }
  }

  return { vectors, stats, model };
}

function estimateEmbeddingTokens(embeddedChars) {
  return Math.ceil(embeddedChars / 4);
}

module.exports = {
  createDbStore,
  createMemoryStore,
  loadCommitVectors,
  embeddingModel,
  estimateEmbeddingTokens,
};
