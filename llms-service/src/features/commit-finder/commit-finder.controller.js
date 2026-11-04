const { embedTexts, embedQuery, chatWithUsage } = require('../rag/rag.llm');
const {
  resolveConfig,
  sanitizeCommit,
  dedupeCommits,
  bm25Rank,
  vectorRank,
  reciprocalRankFusion,
  buildContext,
} = require('./commit-search');
const {
  createDbStore,
  loadCommitVectors,
  estimateEmbeddingTokens,
} = require('./commit-embedding-store');

function pricePerMillion(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

function roundUsd(value) {
  return Number(value.toFixed(6));
}

function estimateCost({ embeddingTokens = 0, usage = null }) {
  const inputTokens = Number(usage?.input_tokens ?? usage?.prompt_tokens ?? 0);
  const outputTokens = Number(usage?.output_tokens ?? usage?.completion_tokens ?? 0);
  const embeddingUsd = (embeddingTokens / 1_000_000) * pricePerMillion('COMMIT_EMBED_PRICE_PER_MTOK', 0.15);
  const chatInputUsd = (inputTokens / 1_000_000) * pricePerMillion('GROQ_INPUT_PRICE_PER_MTOK', 0.15);
  const chatOutputUsd = (outputTokens / 1_000_000) * pricePerMillion('GROQ_OUTPUT_PRICE_PER_MTOK', 0.60);
  return {
    currency: 'USD',
    embeddingTokens,
    chatInputTokens: inputTokens,
    chatOutputTokens: outputTokens,
    embeddingUsd: roundUsd(embeddingUsd),
    chatInputUsd: roundUsd(chatInputUsd),
    chatOutputUsd: roundUsd(chatOutputUsd),
    totalUsd: roundUsd(embeddingUsd + chatInputUsd + chatOutputUsd),
  };
}

async function retrieveCommits(question, commits, options = {}) {
  const started = Date.now();
  const config = resolveConfig(options);
  const repo = options.repo || 'unknown';
  const store = options.store || createDbStore();
  const embedTextsFn = options.embedTexts || embedTexts;
  const embedQueryFn = options.embedQuery || embedQuery;

  const bm25 = bm25Rank(commits, question, config);
  const candidates = dedupeCommits([
    ...bm25.slice(0, config.bm25RankLimit).map((entry) => entry.commit),
    ...commits.slice(0, config.newestCandidates),
  ]);

  let vectorRanking = [];
  let embeddingStats = {
    hits: 0,
    misses: 0,
    embedded: 0,
    embeddedChars: 0,
    degraded: false,
    model: null,
  };
  let embeddingMilliseconds = 0;

  if (config.mode !== 'bm25') {
    try {
      const embeddingStarted = Date.now();
      const loaded = await loadCommitVectors(repo, candidates, {
        store,
        embedTexts: embedTextsFn,
        model: options.model,
        batchSize: options.embedBatchSize ?? config.embedBatchSize,
      });
      embeddingStats = loaded.stats;
      embeddingMilliseconds = Date.now() - embeddingStarted;

      if (loaded.vectors.size === candidates.length) {
        const queryVector = await embedQueryFn(question);
        vectorRanking = vectorRank(candidates, loaded.vectors, queryVector);
      }
    } catch (error) {
      console.error('commit retrieval embeddings failed; using lexical ranking', error.message);
    }
  }

  let ranking;
  let mode;
  if (config.mode === 'vector' && vectorRanking.length > 0) {
    ranking = vectorRanking;
    mode = 'vector';
  } else if (config.mode !== 'bm25' && vectorRanking.length > 0) {
    ranking = reciprocalRankFusion([bm25, vectorRanking], {
      k: config.rrfK,
      weights: [config.bm25Weight, config.vectorWeight],
    });
    mode = 'hybrid-rrf';
  } else {
    ranking = bm25;
    mode = 'bm25';
  }

  let retrieved = ranking.slice(0, config.retrievalLimit).map((entry) => entry.commit);
  if (vectorRanking.length === 0) {
    retrieved = dedupeCommits([
      ...retrieved,
      ...commits.slice(0, Math.min(5, config.retrievalLimit)),
    ]).slice(0, config.retrievalLimit);
  }

  return {
    commits: retrieved,
    meta: {
      mode,
      milliseconds: Date.now() - started,
      embeddingMilliseconds,
      corpus: commits.length,
      candidates: candidates.length,
      topK: config.retrievalLimit,
      bm25Candidates: config.bm25RankLimit,
      newestCandidates: config.newestCandidates,
      fusionK: config.rrfK,
      weights: { bm25: config.bm25Weight, vector: config.vectorWeight },
      cache: {
        hits: embeddingStats.hits,
        misses: embeddingStats.misses,
        embedded: embeddingStats.embedded,
        hitRate: candidates.length > 0 ? Number((embeddingStats.hits / candidates.length).toFixed(3)) : 0,
        degraded: embeddingStats.degraded,
      },
      embedding: {
        model: embeddingStats.model,
        estimatedTokens: estimateEmbeddingTokens(embeddingStats.embeddedChars),
      },
    },
  };
}

function buildMessages(question, repo, commits) {
  const context = buildContext(commits);
  const instructions = `You are ByteBin's Git Commit Finder. A user connected a GitHub repository and asked where or how something was implemented. A retrieval step has selected the commit-history entries below that are most relevant to the question.

Answer using ONLY the commits in the retrieved history. Never invent a commit, commit hash, date, author, file name, or link.

For each relevant commit, use this Markdown structure:

### Commit #<short sha> — <date>
- **Author:** <author>
- **Message:** <commit message first line>
- **Files:** <files changed, or "not available">
- **Why this matches:** <one or two sentences explaining how it relates to the question>
- **Link:** <commit url>

Use the description and bounded diff summary when present to explain where and how the change was made. Do not quote large code blocks; summarize the evidence and point back to the source commit.

Rules:
- Put the most relevant commit first.
- Use the short SHA exactly as given.
- Keep the commit number in the heading as #<short sha>.
- If several commits form the implementation together, list all of them.
- If none of the retrieved commits are relevant, say so plainly and suggest a more specific search phrase.
- Do not include a summary of every commit; only the relevant ones.
- Respond in clean Markdown.

Repository: ${repo}`;

  return [
    { role: 'system', content: instructions },
    { role: 'user', content: `Question: ${question}\n\nRetrieved commit history:\n${context}` },
  ];
}

async function queryCommits(req, res) {
  try {
    const { repo, question, commits: rawCommits } = req.body || {};
    const commits = dedupeCommits((Array.isArray(rawCommits) ? rawCommits : []).map(sanitizeCommit).filter(Boolean));

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ success: false, message: 'question required' });
    }
    if (commits.length === 0) {
      return res.status(400).json({ success: false, message: 'no valid commits provided' });
    }

    const started = Date.now();
    const retrieved = await retrieveCommits(question, commits, { repo });
    const { content: answer, usage } = await chatWithUsage(buildMessages(question, repo, retrieved.commits));

    res.json({
      success: true,
      answer,
      commits: retrieved.commits,
      scanned: commits.length,
      retrieval: {
        ...retrieved.meta,
        totalMilliseconds: Date.now() - started,
      },
      usage,
      cost: estimateCost({
        embeddingTokens: retrieved.meta.embedding.estimatedTokens,
        usage,
      }),
    });
  } catch (err) {
    console.error('queryCommits error', err);
    res.status(500).json({ success: false, message: 'commit query failed', error: err.message });
  }
}

module.exports = { queryCommits, retrieveCommits, estimateCost, buildMessages };
