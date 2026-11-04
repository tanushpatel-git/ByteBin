const MAX_MESSAGE_CHARS = 2000;
const MAX_DESCRIPTION_CHARS = 1000;
const MAX_DIFF_SUMMARY_CHARS = 1000;
const MAX_FILES = 40;
const MAX_EMBEDDING_TEXT_CHARS = 4000;

const STOP_WORDS = new Set([
  'where', 'when', 'what', 'which', 'who', 'why', 'how', 'did', 'does', 'do', 'i', 'me', 'my',
  'we', 'our', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'is', 'was',
  'were', 'be', 'been', 'this', 'that', 'these', 'those', 'it', 'its', 'implement', 'implemented',
  'implementation', 'code', 'coded', 'add', 'added', 'make', 'made', 'change', 'changed', 'commit',
  'commits', 'please', 'find', 'show', 'tell', 'can', 'you', 'with', 'from', 'into', 'about',
]);

function numberFromEnv(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function resolveConfig(overrides = {}) {
  const env = process.env;
  return {
    mode: overrides.mode || env.COMMIT_SEARCH_MODE || 'hybrid',
    bm25K1: numberFromEnv(env.COMMIT_BM25_K1, 1.2),
    bm25B: numberFromEnv(env.COMMIT_BM25_B, 0.75),
    bm25RankLimit: numberFromEnv(overrides.bm25RankLimit ?? env.COMMIT_BM25_RANK_LIMIT, 80),
    newestCandidates: numberFromEnv(overrides.newestCandidates ?? env.COMMIT_NEWEST_CANDIDATES, 20),
    retrievalLimit: numberFromEnv(overrides.retrievalLimit ?? env.COMMIT_RETRIEVAL_LIMIT, 16),
    rrfK: numberFromEnv(env.COMMIT_RRF_K, 60),
    bm25Weight: numberFromEnv(env.COMMIT_BM25_WEIGHT, 1),
    vectorWeight: numberFromEnv(env.COMMIT_VECTOR_WEIGHT, 1),
    embedBatchSize: numberFromEnv(overrides.embedBatchSize ?? env.COMMIT_EMBED_BATCH_SIZE, 32),
  };
}

function sanitizeCommit(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const sha = typeof raw.sha === 'string' ? raw.sha.trim().slice(0, 64) : '';
  if (!sha) return null;

  const message = String(raw.message ?? raw.commitMessage ?? '').slice(0, MAX_MESSAGE_CHARS);
  const derivedDescription = message.split('\n').slice(1).join('\n').trim();
  const description = String(raw.description ?? derivedDescription ?? '').trim().slice(0, MAX_DESCRIPTION_CHARS);
  const diffSummary = String(raw.diffSummary ?? raw.diff_summary ?? '').trim().slice(0, MAX_DIFF_SUMMARY_CHARS);
  const files = Array.isArray(raw.files)
    ? raw.files.filter((file) => typeof file === 'string' && file.trim()).map((file) => file.trim().slice(0, 300)).slice(0, MAX_FILES)
    : [];

  return {
    sha,
    shortSha: (typeof raw.shortSha === 'string' && raw.shortSha) || sha.slice(0, 7),
    message,
    description,
    diffSummary,
    author: String(raw.author ?? raw.authorName ?? 'Unknown').slice(0, 200),
    date: String(raw.date ?? '').slice(0, 80),
    url: String(raw.url ?? '').slice(0, 500),
    files,
  };
}

function dedupeCommits(commits) {
  const seen = new Set();
  const result = [];
  for (const commit of commits) {
    if (seen.has(commit.sha)) continue;
    seen.add(commit.sha);
    result.push(commit);
  }
  return result;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9_#./-]+/)
    .map((token) => token.replace(/^[./#-]+|[./#-]+$/g, ''))
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function headline(commit) {
  return commit.message.split('\n')[0] || '';
}

function documentTokens(commit) {
  const headlineTokens = tokenize(headline(commit));
  const descriptionTokens = tokenize(commit.description);
  const fileTokens = [...new Set(commit.files.flatMap(tokenize))];
  const diffTokens = tokenize(commit.diffSummary);
  return [
    ...headlineTokens, ...headlineTokens, ...headlineTokens,
    ...descriptionTokens, ...descriptionTokens,
    ...fileTokens, ...fileTokens,
    ...diffTokens,
  ];
}

function bm25Rank(commits, question, options = {}) {
  const queryTokens = [...new Set(tokenize(question))];
  const k1 = options.k1 ?? 1.2;
  const b = options.b ?? 0.75;
  const docs = commits.map((commit, index) => {
    const tokens = documentTokens(commit);
    const termFrequency = new Map();
    for (const token of tokens) termFrequency.set(token, (termFrequency.get(token) || 0) + 1);
    return { commit, index, termFrequency, length: tokens.length };
  });

  const totalDocs = docs.length || 1;
  const averageLength = docs.reduce((sum, doc) => sum + doc.length, 0) / totalDocs || 1;
  const documentFrequency = new Map();
  for (const token of queryTokens) {
    let count = 0;
    for (const doc of docs) if (doc.termFrequency.has(token)) count += 1;
    documentFrequency.set(token, count);
  }

  const scored = docs.map((doc) => {
    let score = 0;
    for (const token of queryTokens) {
      const frequency = doc.termFrequency.get(token) || 0;
      if (!frequency) continue;
      const docsWithToken = documentFrequency.get(token) || 0;
      const idf = Math.log(1 + (totalDocs - docsWithToken + 0.5) / (docsWithToken + 0.5));
      const denominator = frequency + k1 * (1 - b + b * (doc.length / averageLength));
      score += idf * (frequency * (k1 + 1)) / denominator;
    }
    return { commit: doc.commit, score, index: doc.index };
  });

  scored.sort((a, b2) => b2.score - a.score || a.index - b2.index);
  return scored;
}

function cosine(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-8);
}

function vectorRank(commits, vectorsBySha, queryVector) {
  return commits
    .map((commit, index) => {
      const vector = vectorsBySha.get(commit.sha);
      return { commit, index, score: vector ? cosine(queryVector, vector) : -1 };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function reciprocalRankFusion(rankings, options = {}) {
  const k = options.k ?? 60;
  const weights = options.weights ?? [];
  const fused = new Map();

  rankings.forEach((ranking, rankingIndex) => {
    const weight = numberFromEnv(weights[rankingIndex], 1);
    ranking.forEach((entry, rankIndex) => {
      const contribution = weight / (k + rankIndex + 1);
      const current = fused.get(entry.commit.sha);
      if (current) {
        current.score += contribution;
      } else {
        fused.set(entry.commit.sha, {
          commit: entry.commit,
          score: contribution,
          firstRank: rankIndex,
        });
      }
    });
  });

  return [...fused.values()].sort((a, b) => b.score - a.score || a.firstRank - b.firstRank);
}

function commitEmbeddingText(commit) {
  return [
    `Commit ${commit.shortSha}`,
    `Message: ${commit.message || '(no message)'}`,
    commit.description ? `Description: ${commit.description}` : '',
    commit.files.length > 0 ? `Files: ${commit.files.join(', ')}` : '',
    commit.diffSummary ? `Diff: ${commit.diffSummary}` : '',
  ].filter(Boolean).join('\n').slice(0, MAX_EMBEDDING_TEXT_CHARS);
}

function commitText(commit) {
  return [
    `Commit #${commit.shortSha}`,
    `Date: ${commit.date || 'unknown'}`,
    `Author: ${commit.author}`,
    `Message: ${commit.message || '(no message)'}`,
    commit.description ? `Description: ${commit.description}` : '',
    `Files changed: ${commit.files.length > 0 ? commit.files.join(', ') : 'not provided'}`,
    commit.diffSummary ? `Diff summary: ${commit.diffSummary}` : '',
    `Link: ${commit.url || 'not provided'}`,
  ].filter(Boolean).join('\n');
}

function buildContext(commits) {
  return commits
    .map((commit, index) => `### Commit ${index + 1}\n${commitText(commit)}`)
    .join('\n\n');
}

module.exports = {
  resolveConfig,
  sanitizeCommit,
  dedupeCommits,
  tokenize,
  bm25Rank,
  cosine,
  vectorRank,
  reciprocalRankFusion,
  commitEmbeddingText,
  commitText,
  buildContext,
};
