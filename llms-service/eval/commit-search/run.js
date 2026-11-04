require('dotenv').config({ quiet: true });

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const {
  retrieveCommits,
  estimateCost,
  buildMessages,
} = require('../../src/features/commit-finder/commit-finder.controller');
const { commitText } = require('../../src/features/commit-finder/commit-search');
const { createDbStore, createMemoryStore } = require('../../src/features/commit-finder/commit-embedding-store');
const { chatWithUsage, embedTexts, embedQuery } = require('../../src/features/rag/rag.llm');
const { pool, ensureCommitEmbeddingSchema } = require('../../src/lib/postgres');

const HERE = __dirname;
const REPO_ROOT = path.resolve(HERE, '../../..');

function parseArgs(argv) {
  const args = {
    cases: path.join(HERE, 'cases.json'),
    corpusFile: null,
    repoRoot: REPO_ROOT,
    maxCommits: 300,
    modes: ['bm25', 'hybrid', 'vector'],
    top: 16,
    bm25Candidates: 80,
    newestCandidates: 20,
    repeats: 2,
    answers: false,
    answerModes: ['hybrid'],
    judge: false,
    store: process.env.DATABASE_URL ? 'db' : 'memory',
    resetCache: false,
    retries: 3,
    retryDelayMs: 62000,
    embedBatchSize: 16,
    answerRetries: 6,
    answerRetryDelayMs: 6000,
    out: path.join(HERE, 'last-run.json'),
  };

  for (let index = 2; index < argv.length; index++) {
    const arg = argv[index];
    const next = () => argv[++index];
    if (arg === '--cases') args.cases = path.resolve(next());
    else if (arg === '--corpus') args.corpusFile = path.resolve(next());
    else if (arg === '--repo-root') args.repoRoot = path.resolve(next());
    else if (arg === '--max-commits') args.maxCommits = Number(next());
    else if (arg === '--modes') args.modes = next().split(',').map((mode) => mode.trim()).filter(Boolean);
    else if (arg === '--top') args.top = Number(next());
    else if (arg === '--bm25-candidates') args.bm25Candidates = Number(next());
    else if (arg === '--newest-candidates') args.newestCandidates = Number(next());
    else if (arg === '--repeats') args.repeats = Number(next());
    else if (arg === '--answers') args.answers = true;
    else if (arg === '--answer-modes') args.answerModes = next().split(',').map((mode) => mode.trim()).filter(Boolean);
    else if (arg === '--judge') { args.judge = true; args.answers = true; }
    else if (arg === '--store') args.store = next();
    else if (arg === '--reset-cache') args.resetCache = true;
    else if (arg === '--retries') args.retries = Number(next());
    else if (arg === '--retry-delay') args.retryDelayMs = Number(next());
    else if (arg === '--embed-batch') args.embedBatchSize = Number(next());
    else if (arg === '--answer-retries') args.answerRetries = Number(next());
    else if (arg === '--answer-retry-delay') args.answerRetryDelayMs = Number(next());
    else if (arg === '--out') args.out = path.resolve(next());
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node eval/commit-search/run.js [--modes bm25,hybrid,vector] [--top 16] [--answers] [--judge] [--reset-cache] [--store db|memory]');
      process.exit(0);
    }
  }

  return args;
}

function isRetryableEmbeddingError(error) {
  return /429|quota|rate limit|empty vectors|temporar/i.test(String(error?.message || ''));
}

async function withRetry(operation, args) {
  let lastError;
  for (let attempt = 0; attempt <= args.retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === args.retries || !isRetryableEmbeddingError(error)) throw error;
      const waitMs = args.retryDelayMs * (attempt + 1);
      console.warn(`embedding rate limit; retrying in ${Math.round(waitMs / 1000)}s (${attempt + 1}/${args.retries})`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  throw lastError;
}

function makeEmbedders(args) {
  return {
    embedTexts: (texts) => withRetry(async () => {
      const vectors = await embedTexts(texts);
      if (
        !Array.isArray(vectors)
        || vectors.length !== texts.length
        || vectors.some((vector) => !Array.isArray(vector) || vector.length === 0)
      ) {
        throw new Error(`embedding provider returned empty vectors for ${texts.length} commits`);
      }
      return vectors;
    }, args),
    embedQuery: (text) => withRetry(() => embedQuery(text), args),
  };
}

function exportGitCorpus(repoRoot, maxCommits) {
  const pretty = '%H%x1f%an%x1f%aI%x1f%B';
  const output = execFileSync(
    'git',
    ['-C', repoRoot, 'log', `-n`, String(maxCommits), `--pretty=format:${pretty}`, '--numstat'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );

  const commits = [];
  let current = null;
  const stats = new Map();

  for (const line of output.split('\n')) {
    const header = line.match(/^([0-9a-f]{40})\x1f([^\x1f]*)\x1f([^\x1f]*)\x1f(.*)$/);
    if (header) {
      if (current) commits.push(current);
      current = {
        sha: header[1],
        author: header[2],
        date: header[3],
        message: header[4],
        files: [],
      };
      continue;
    }
    if (!current) continue;

    const stat = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
    if (stat) {
      const file = stat[3];
      current.files.push(file);
      const existing = stats.get(current.sha) || [];
      existing.push({
        file,
        additions: stat[1] === '-' ? 0 : Number(stat[1]),
        deletions: stat[2] === '-' ? 0 : Number(stat[2]),
      });
      stats.set(current.sha, existing);
      continue;
    }

    if (line.trim()) current.message += `\n${line}`;
  }
  if (current) commits.push(current);

  return commits.map((commit) => {
    const fileStats = stats.get(commit.sha) || [];
    const diffSummary = fileStats
      .slice(0, 5)
      .map((entry) => `${entry.file} (+${entry.additions}/-${entry.deletions})`)
      .join('; ')
      .slice(0, 700);
    const message = commit.message.trim();
    const [firstLine, ...rest] = message.split('\n');
    return {
      sha: commit.sha,
      shortSha: commit.sha.slice(0, 7),
      message,
      description: rest.join('\n').trim().slice(0, 1000),
      diffSummary,
      author: commit.author,
      date: commit.date,
      url: `https://github.com/tanushpatel/ByteBin/commit/${commit.sha}`,
      files: [...new Set(commit.files)].slice(0, 40),
      headline: firstLine,
    };
  });
}

function loadCorpus(args) {
  if (args.corpusFile) {
    const raw = JSON.parse(fs.readFileSync(args.corpusFile, 'utf8'));
    const commits = Array.isArray(raw) ? raw : raw.commits;
    if (!Array.isArray(commits)) throw new Error('corpus file must contain an array or a commits array');
    return commits.slice(0, args.maxCommits);
  }
  return exportGitCorpus(args.repoRoot, args.maxCommits);
}

function rankExpected(retrieved, expectedShas) {
  const retrievedShas = retrieved.map((commit) => commit.sha);
  let bestRank = null;
  let hits = 0;
  for (const expected of expectedShas) {
    const rank = retrievedShas.findIndex((sha) => sha.startsWith(expected));
    if (rank !== -1) {
      hits += 1;
      const oneBased = rank + 1;
      if (bestRank === null || oneBased < bestRank) bestRank = oneBased;
    }
  }
  return {
    hits,
    bestRank,
    recall: expectedShas.length > 0 ? hits / expectedShas.length : 0,
    reciprocalRank: bestRank ? 1 / bestRank : 0,
  };
}

function extractCitedShas(answer) {
  const found = new Set();
  for (const match of String(answer).matchAll(/\b([0-9a-f]{7,40})\b/gi)) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

function citedPrefixMatches(cited, shas) {
  return shas.some((sha) => sha.toLowerCase().startsWith(cited));
}

function isRetryableChatError(error) {
  return /429|rate limit|tokens per minute|TPM|quota/i.test(String(error?.message || ''));
}

async function chatWithRetry(messages, args) {
  let lastError;
  for (let attempt = 0; attempt <= args.answerRetries; attempt++) {
    try {
      return await chatWithUsage(messages);
    } catch (error) {
      lastError = error;
      if (attempt === args.answerRetries || !isRetryableChatError(error)) throw error;
      const retryAfterSeconds = Number(error?.headers?.get?.('retry-after')) || 0;
      const waitMs = Math.max(retryAfterSeconds * 1000, args.answerRetryDelayMs * (attempt + 1));
      console.warn(`chat rate limit; retrying in ${Math.round(waitMs / 1000)}s (${attempt + 1}/${args.answerRetries})`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  throw lastError;
}

async function judgeAnswer(question, expectedShas, retrieved, answer, args) {
  const prompt = `You are grading a commit-finder answer.

Question: ${question}
Expected commit prefixes: ${expectedShas.join(', ') || '(none)'}
Retrieved commits:\n${retrieved.map((commit) => commitText(commit)).join('\n\n')}
Answer:\n${answer}

Return only JSON: {"score": <0 to 1>, "reason": "<one sentence>"}. Score 1 when the answer identifies the expected commit(s) and explains why they answer the question. Score 0 when it is wrong or irrelevant.`;
  try {
    const { content } = await chatWithRetry([{ role: 'user', content: prompt }], args);
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return { score: null, reason: 'judge returned no JSON' };
    const parsed = JSON.parse(match[0]);
    return {
      score: Number.isFinite(parsed.score) ? parsed.score : null,
      reason: typeof parsed.reason === 'string' ? parsed.reason : '',
    };
  } catch (error) {
    return { score: null, reason: `judge failed: ${error.message}` };
  }
}

function formatNumber(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : '-';
}

function printModeSummary(mode, pass, summary) {
  console.log(`\n${mode.toUpperCase()} · pass ${pass}`);
  console.log(`  hit@1=${formatNumber(summary.hitAt1)}  hit@k=${formatNumber(summary.hitAtK)}  recall@k=${formatNumber(summary.recallAtK)}  MRR=${formatNumber(summary.mrr)}`);
  console.log(`  avg latency=${formatNumber(summary.averageLatencyMs, 1)}ms  embedding=${formatNumber(summary.averageEmbeddingMs, 1)}ms  cache hit=${formatNumber(summary.cacheHitRate * 100, 1)}%  embedded=${summary.embeddedCommits}`);
  console.log(`  est. embedding cost=$${summary.estimatedEmbeddingUsd.toFixed(6)}  (${summary.estimatedEmbeddingTokens} tokens)`);
  if (summary.averageAnswerLatencyMs !== undefined) {
    console.log(`  answers: citation recall=${formatNumber(summary.averageCitationRecall)}  invented SHAs=${summary.inventedShas}  avg answer=${formatNumber(summary.averageAnswerLatencyMs, 1)}ms  cost=$${summary.estimatedTotalUsd.toFixed(6)}`);
    if (summary.averageJudgeScore !== undefined && summary.averageJudgeScore !== null) {
      console.log(`  judge score=${formatNumber(summary.averageJudgeScore)}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const cases = JSON.parse(fs.readFileSync(args.cases, 'utf8'));
  const repo = cases.repo || 'tanushpatel/ByteBin';
  const commits = loadCorpus(args);

  if (commits.length === 0) throw new Error('corpus is empty');
  const knownShas = new Set(commits.map((commit) => commit.sha));
  for (const question of cases.questions) {
    for (const expected of question.expectedShas || []) {
      if (![...knownShas].some((sha) => sha.startsWith(expected))) {
        console.warn(`warning: expected SHA ${expected} (${question.id}) is not in the ${commits.length}-commit corpus`);
      }
    }
  }

  const store = args.store === 'memory' ? createMemoryStore() : createDbStore();
  const embedders = makeEmbedders(args);
  if (args.store === 'db') {
    await ensureCommitEmbeddingSchema();
    if (args.resetCache) {
      await pool.query('DELETE FROM commit_embeddings WHERE repo = $1', [repo]);
      console.log(`reset persisted embeddings for ${repo}`);
    }
  }

  console.log(`corpus: ${commits.length} commits from ${args.corpusFile || args.repoRoot}`);
  console.log(`questions: ${cases.questions.length}  modes: ${args.modes.join(', ')}  store: ${args.store}  top=${args.top}`);

  const results = {
    repo,
    corpusSize: commits.length,
    generatedAt: new Date().toISOString(),
    args,
    modes: {},
  };

  for (const mode of args.modes) {
    const modeResults = { passes: [] };
    for (let pass = 1; pass <= args.repeats; pass++) {
      const questionResults = [];
      for (const question of cases.questions) {
        const retrievalStarted = Date.now();
        const retrieval = await retrieveCommits(question.question, commits, {
          repo,
          mode,
          retrievalLimit: args.top,
          bm25RankLimit: args.bm25Candidates,
          newestCandidates: args.newestCandidates,
          store,
          embedTexts: embedders.embedTexts,
          embedQuery: embedders.embedQuery,
          embedBatchSize: args.embedBatchSize,
        });
        const retrievalLatencyMs = Date.now() - retrievalStarted;
        const expected = question.expectedShas || [];
        const relevance = rankExpected(retrieval.commits, expected);

        const result = {
          id: question.id,
          question: question.question,
          expectedShas: expected,
          retrievedShas: retrieval.commits.map((commit) => commit.shortSha),
          relevance,
          retrieval: retrieval.meta,
          retrievalLatencyMs,
        };

        const shouldAnswer = args.answers && pass === 1 && args.answerModes.includes(mode);
        if (shouldAnswer) {
          const answerStarted = Date.now();
          const { content: answer, usage } = await chatWithRetry(buildMessages(question.question, repo, retrieval.commits), args);
          const answerLatencyMs = Date.now() - answerStarted;
          const cited = extractCitedShas(answer);
          const retrievedShas = retrieval.commits.map((commit) => commit.sha);
          const invented = cited.filter((sha) => !citedPrefixMatches(sha, retrievedShas));
          const citedExpected = expected.filter((prefix) => citedPrefixMatches(prefix, cited));
          const judge = args.judge ? await judgeAnswer(question.question, expected, retrieval.commits, answer, args) : null;

          result.answer = {
            text: answer,
            latencyMs: answerLatencyMs,
            usage,
            cost: estimateCost({ embeddingTokens: retrieval.meta.embedding.estimatedTokens, usage }),
            citationRecall: expected.length > 0 ? citedExpected.length / expected.length : 1,
            citedExpected,
            inventedShas: invented,
            judge,
          };
        }

        questionResults.push(result);
      }

      const summary = summarize(questionResults);
      modeResults.passes.push({ pass, summary, questions: questionResults });
      printModeSummary(mode, pass, summary);
    }
    results.modes[mode] = modeResults;
  }

  fs.writeFileSync(args.out, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`\nwrote ${args.out}`);

  if (args.store === 'db') {
    await pool.end();
  }
}

function summarize(questionResults) {
  const count = questionResults.length || 1;
  const latency = questionResults.reduce((sum, result) => sum + result.retrievalLatencyMs, 0);
  const embeddingLatency = questionResults.reduce((sum, result) => sum + (result.retrieval.embeddingMilliseconds || 0), 0);
  const hits = questionResults.reduce((sum, result) => sum + result.retrieval.cache.hits, 0);
  const misses = questionResults.reduce((sum, result) => sum + result.retrieval.cache.misses, 0);
  const tokens = questionResults.reduce((sum, result) => sum + result.retrieval.embedding.estimatedTokens, 0);
  const answered = questionResults.filter((result) => result.answer);
  const summary = {
    hitAt1: questionResults.filter((result) => result.relevance.bestRank === 1).length / count,
    hitAtK: questionResults.filter((result) => result.relevance.bestRank !== null).length / count,
    recallAtK: questionResults.reduce((sum, result) => sum + result.relevance.recall, 0) / count,
    mrr: questionResults.reduce((sum, result) => sum + result.relevance.reciprocalRank, 0) / count,
    averageLatencyMs: latency / count,
    averageEmbeddingMs: embeddingLatency / count,
    cacheHitRate: hits + misses > 0 ? hits / (hits + misses) : 0,
    embeddedCommits: questionResults.reduce((sum, result) => sum + result.retrieval.cache.embedded, 0),
    estimatedEmbeddingTokens: tokens,
    estimatedEmbeddingUsd: questionResults.reduce((sum, result) => sum + estimateCost({ embeddingTokens: result.retrieval.embedding.estimatedTokens }).embeddingUsd, 0),
  };

  if (answered.length > 0) {
    summary.averageAnswerLatencyMs = answered.reduce((sum, result) => sum + result.answer.latencyMs, 0) / answered.length;
    summary.averageCitationRecall = answered.reduce((sum, result) => sum + result.answer.citationRecall, 0) / answered.length;
    summary.inventedShas = answered.reduce((sum, result) => sum + result.answer.inventedShas.length, 0);
    summary.estimatedTotalUsd = answered.reduce((sum, result) => sum + result.answer.cost.totalUsd, 0);
    const judged = answered.map((result) => result.answer.judge).filter((judge) => judge && Number.isFinite(judge.score));
    if (judged.length > 0) summary.averageJudgeScore = judged.reduce((sum, judge) => sum + judge.score, 0) / judged.length;
  }

  return summary;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
