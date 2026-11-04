# Commit Search Retrieval

This document records the retrieval work behind **Git Commit Finding**: what changed, why it changed, how it is measured, and what the measurements showed. The feature-level readme is still [`docs/commitSearch.md`](./commitSearch.md).

---

## 1. What changed

The commit finder used to do a lexical prefilter and then embed candidates again on every question. That had three problems:

1. **Repeated embedding work.** The same commits were embedded for every question, paying the same latency and token cost repeatedly.
2. **One retrieval signal at a time.** Lexical matching is fast and precise for names, paths, and hashes, but weak on paraphrases. Vector matching is the opposite.
3. **Thin commit content.** The prompt saw a message and a file-name list. It did not see the commit body or a bounded summary of what changed.

The retrieval path now does the following:

- **Persists commit embeddings** in PostgreSQL, keyed by `(repo, sha)`, so a commit is embedded once and reused across questions.
- **Ranks with BM25**, using the commit headline, description, changed files, and bounded diff summary.
- **Ranks with vector similarity** over the persisted embeddings.
- **Fuses the two rankings with Reciprocal Rank Fusion (RRF)** instead of trusting one list.
- **Enriches commit content** with the commit description and a bounded diff summary produced from GitHub's commit-detail response.
- **Measures itself** with a repeatable eval harness that reports hit@1, hit@k, recall@k, MRR, retrieval latency, embedding-cache hit rate, embedding tokens/cost, answer citation recall, invented SHAs, judge score, and answer cost.

The request still falls back to lexical ranking if embeddings are unavailable, so a Gemini outage does not break the feature.

---

## 2. Retrieval flow

```text
Question + commit corpus
        |
        v
sanitize + dedupe commits
        |
        +--> BM25 ranking (headline, description, files, diff summary)
        |
        +--> candidate pool: top N BM25 + newest M
                |
                v
        persisted embeddings lookup (repo + sha + model)
                |
                +--> cache hit  -> reuse vector
                +--> cache miss -> embed batch, persist each batch
                |
                v
        vector ranking (cosine similarity)
                |
                v
        Reciprocal Rank Fusion (BM25 rank + vector rank)
                |
                v
        top K commits -> prompt -> Groq answer
```

### Modes

| Mode | Behavior |
| --- | --- |
| `hybrid` | BM25 + vector, fused with RRF. Default. |
| `vector` | Vector ranking only. |
| `bm25` | Lexical ranking only; no embeddings are requested. |

If the embedding step fails or returns unusable vectors, the controller logs the failure and uses the BM25 ranking. The request still succeeds.

---

## 3. Persisted embeddings

### Schema

`llms-service/src/lib/postgres.js` creates the table during startup:

```sql
CREATE TABLE IF NOT EXISTS commit_embeddings (
  repo TEXT NOT NULL,
  sha TEXT NOT NULL,
  model TEXT NOT NULL,
  embedding JSONB NOT NULL,
  embedded_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (repo, sha)
);
CREATE INDEX IF NOT EXISTS idx_commit_embeddings_repo ON commit_embeddings(repo);
```

### Cache behavior

- The cache key is **repo + SHA + embedding model**. A model change naturally refreshes the vectors.
- New commits have new SHAs, so they miss the cache and are embedded on first use.
- Embedding batches are written **as they succeed**. If a later batch fails, earlier batches remain cached for the next request.
- Batch size is configurable with `COMMIT_EMBED_BATCH_SIZE` (default `32`).
- The provider response is validated. A batch containing empty vectors is rejected instead of being cached as a useless zero vector.

The store implementation is split so it can run without PostgreSQL:

- `createDbStore()` uses `commit_embeddings`.
- `createMemoryStore()` is used by unit tests and local experiments.

---

## 4. Ranking signals

### BM25

The BM25 document is built from:

- commit headline (weighted 3×)
- commit description (weighted 2×)
- changed file paths (weighted 2×)
- bounded diff summary (weighted 1×)

The question is tokenized with English stop-word removal. Tokens such as `where`, `did`, `implemented`, `code`, and `commit` are dropped so they do not dominate the score.

### Vector similarity

The embedding text is a bounded summary of the commit:

```text
Commit <short sha>
<headline>
<description>
Files: <files>
Diff: <bounded diff summary>
```

Vectors are compared with cosine similarity. Commits without a vector are kept at the end of the vector ranking instead of being silently dropped.

### Reciprocal Rank Fusion

RRF combines the two ranked lists by rank rather than raw score:

```text
score = sum(weight / (k + rank))
```

The default `k` is `60`, and both signals have weight `1`. This avoids the need to normalize BM25 scores and cosine similarities onto the same scale.

---

## 5. Richer commit content

The client now loads commit details for the commits it enriches. The GitHub commit-detail response supplies:

- the commit body (`description`)
- changed files
- per-file additions and deletions
- a bounded patch excerpt

The diff summary is deliberately small:

| Limit | Value |
| --- | --- |
| Files included in a summary | 5 |
| Total diff-summary characters | 700 |
| Changed lines per file | 4 |
| Characters per changed line | 120 |

The server also bounds the payload: message `2000` characters, description `1000`, diff summary `1000`, and file list `40`.

This gives retrieval and generation useful signal without letting a single large commit dominate the context window or the request size.

---

## 6. Configuration

All server-side knobs are environment variables with safe defaults:

| Variable | Default | Purpose |
| --- | --- | --- |
| `COMMIT_SEARCH_MODE` | `hybrid` | `hybrid`, `vector`, or `bm25`. |
| `COMMIT_BM25_K1` | `1.2` | BM25 term-frequency saturation. |
| `COMMIT_BM25_B` | `0.75` | BM25 length normalization. |
| `COMMIT_BM25_RANK_LIMIT` | `80` | BM25 candidates considered for fusion. |
| `COMMIT_NEWEST_CANDIDATES` | `20` | Newest commits added to the candidate pool. |
| `COMMIT_RETRIEVAL_LIMIT` | `16` | Commits passed to generation. |
| `COMMIT_RRF_K` | `60` | RRF rank constant. |
| `COMMIT_BM25_WEIGHT` | `1` | RRF weight for the BM25 list. |
| `COMMIT_VECTOR_WEIGHT` | `1` | RRF weight for the vector list. |
| `COMMIT_EMBED_BATCH_SIZE` | `32` | Commits embedded per provider call. |
| `COMMIT_EMBED_PRICE_PER_MTOK` | `0.15` | Embedding price used for cost estimates. |
| `GROQ_INPUT_PRICE_PER_MTOK` | `0.15` | Input-token price used for cost estimates. |
| `GROQ_OUTPUT_PRICE_PER_MTOK` | `0.60` | Output-token price used for cost estimates. |
| `GEMINI_EMBED_MODEL` | `gemini-embedding-001` | Embedding model and cache-key component. |

Prices are estimates for reporting only; override them to match the current provider bill.

---

## 7. Eval harness

The harness lives in `llms-service/eval/commit-search/`:

| File | Purpose |
| --- | --- |
| `cases.json` | Real questions about this repository's history and their expected commit prefixes. |
| `run.js` | Builds a corpus from local git history, runs retrieval modes, and writes `last-run.json`. |
| `.gitignore` | Keeps generated runs out of version control. |

Run it from `llms-service`:

```bash
# Lexical only, in-memory cache
node eval/commit-search/run.js --store memory --modes bm25 --repeats 1

# Hybrid cold then warm against PostgreSQL
node eval/commit-search/run.js --store db --reset-cache --modes hybrid --repeats 2

# Add generation and an LLM judge on the first pass
node eval/commit-search/run.js --store db --modes hybrid --repeats 1 --answers --judge
```

Useful options:

- `--max-commits N` limits the corpus.
- `--bm25-candidates N` and `--newest-candidates N` control the candidate pool.
- `--top N` controls how many commits reach the prompt.
- `--retries` / `--retry-delay` handle embedding rate limits.
- `--answer-retries` / `--answer-retry-delay` handle chat rate limits.
- `--embed-batch N` controls embeddings per call.

### Metrics

| Metric | Meaning |
| --- | --- |
| `hit@1` | Share of questions whose expected commit is ranked first. |
| `hit@k` | Share of questions with at least one expected commit in the top `k`. |
| `recall@k` | Share of all expected commits found in the top `k`. |
| `MRR` | Mean reciprocal rank of the best expected commit. |
| `cache hit` | Share of candidate commits served from the embedding cache. |
| `citation recall` | Share of expected commits cited by the generated answer. |
| `invented SHAs` | Hashes cited by the answer that were not in the retrieved set. |
| `judge score` | LLM-graded answer correctness from `0` to `1`. |

---

## 8. Measured results

All runs below used the six real questions in `cases.json` against a 150-commit local corpus, `top=16`, `20` BM25 candidates plus `8` newest commits, and the PostgreSQL store.

### Cold vs warm cache (hybrid)

| Pass | hit@1 | hit@k | recall@k | MRR | Avg retrieval | Embedding time | Cache hit | Embedded | Embedding cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cold | 1.00 | 1.00 | 0.92 | 1.00 | 2356.7 ms | 1812.2 ms | 45.9% | 80 | $0.000792 |
| Warm | 1.00 | 1.00 | 0.92 | 1.00 | 521.0 ms | 4.7 ms | 100% | 0 | $0.000000 |

The warm pass used no new embedding tokens. Retrieval latency dropped by roughly **4.5×** because the candidate vectors came from PostgreSQL.

### Retrieval signal comparison (warm)

| Mode | hit@1 | hit@k | recall@k | MRR | Avg retrieval |
| --- | --- | --- | --- | --- | --- |
| `bm25` | 0.67 | 1.00 | 0.92 | 0.83 | 0.8 ms |
| `vector` | 1.00 | 1.00 | 0.92 | 1.00 | 472.5 ms |
| `hybrid` | 1.00 | 1.00 | 0.92 | 1.00 | 521.0 ms |

BM25 is effectively free, but it ranked the correct commit second on two questions:

- the bin-index drawing question, where a nearby “show the bin index” commit outranks the drawing commits
- the git-workspace tree question, where a “Find Commit shortcut” commit outranks the workspace tree commit

The vector and hybrid rankings put the expected commit first on both. This is the main quality gain from the semantic signal.

> A 300-commit BM25 run scored `hit@1=0.83`, `MRR=0.92`. The 150-commit subset contains the two distractors above, so the lexical baseline is lower there. The comparison is intentionally harder, not a regression.

### Answer quality (hybrid, warm cache)

| Metric | Result |
| --- | --- |
| Citation recall | 0.81 |
| Invented SHAs | 0 |
| Judge score | 0.84 |
| Average answer latency | 20.3 s (includes free-tier Groq TPM retries) |
| Estimated answer cost | $0.004721 for the six answers (judge calls are not separately costed) |

Per-question judge scores ranged from `0.5` to `1.0`. The weakest case was the commit-file-enrichment question: the answer cited the GitHub file-loading commit but not the adjacent API-enrichment commit. The retrieval hit was correct, so this is an answer-completeness issue rather than a retrieval miss.

The answer latency above is end-to-end with throttling. The free Groq tier allows 8,000 tokens per minute; the harness retries with backoff and includes those waits in the measurement. Unthrottled model latency is lower.

---

## 9. Rate limits and operations

### Gemini embeddings

The free tier allows about **100 embedding items per minute**. A cold query with a large candidate pool can exceed that. The harness handles it with `--retries` and `--retry-delay`, and production exposes `COMMIT_EMBED_BATCH_SIZE` so operators can reduce the burst size.

The cache is the main mitigation: the limit is paid once per commit, not once per question.

### Groq generation

The free tier allows **8,000 tokens per minute** for `openai/gpt-oss-120b`. The harness retries with `--answer-retries` and respects the provider's `retry-after` header. Production relies on the gateway's `push` rate-limit scope.

### Failure behavior

- Embedding provider unavailable: BM25 fallback, request still succeeds.
- Embedding cache read/write failure: the request still uses fresh vectors and logs the cache problem.
- Generation provider unavailable: the request fails normally; the UI shows the error.

---

## 10. Files

### Added

| File | Purpose |
| --- | --- |
| `llms-service/src/features/commit-finder/commit-search.js` | Sanitizing, BM25, vector ranking, RRF, embedding text, config. |
| `llms-service/src/features/commit-finder/commit-embedding-store.js` | PostgreSQL and memory stores, cache-aware vector loading. |
| `llms-service/eval/commit-search/cases.json` | Questions and expected commits. |
| `llms-service/eval/commit-search/run.js` | Eval harness and metrics. |
| `llms-service/test/commit-search.test.js` | Unit tests for retrieval primitives. |

### Modified

| File | Change |
| --- | --- |
| `llms-service/src/lib/postgres.js` | `commit_embeddings` schema + startup creation. |
| `llms-service/src/features/commit-finder/commit-finder.controller.js` | Hybrid retrieval, cache loading, retrieval metadata, usage/cost. |
| `llms-service/src/features/rag/rag.llm.js` | `chatWithUsage()` returns token usage. |
| `llms-service/package.json` | `test` and `eval:commit` scripts. |
| `client/src/server/github/app.ts` | Commit description, changed files with additions/deletions, bounded diff summary. |
| `client/src/app/api/github/repos/[repoId]/commits/query/route.ts` | Sends descriptions, files, diff summaries, and passes retrieval/usage/cost through. |
| `client/src/features/commits/api/commits.ts` | Types for the new response fields. |

---

## 11. Verification

```bash
cd llms-service
npm test
node eval/commit-search/run.js --store db --reset-cache --modes hybrid --repeats 2
node eval/commit-search/run.js --store db --modes hybrid --repeats 1 --answers --judge

cd ../client
npm run typecheck
npx eslint src/server/github/app.ts \
  "src/app/api/github/repos/[repoId]/commits/query/route.ts" \
  src/features/commits/api/commits.ts
```

Current results: 11 unit tests pass, client typecheck passes, and the eval numbers above are from the current implementation.

---

## 12. Known limits and next steps

- **Latest window only.** The query route scans at most 300 commits (`3 pages × 100`). Older history needs a larger window or a background index.
- **First query is still expensive.** A cold cache pays the embedding latency and token cost for the candidate pool. Persistence removes it from every later question.
- **Candidate pool is bounded.** `80` BM25 + `20` newest keeps the request affordable; a commit outside that pool cannot be recovered by vector ranking. Raising the pool raises cold latency.
- **Free-tier throughput.** Gemini and Groq free tiers are the practical ceiling for demos; production needs paid quotas or a smaller context.
- **Eval size.** Six questions is a useful regression harness, not a statistically strong benchmark. Add more cases before trusting small differences.
- **Answer completeness.** The weakest answer score came from an incomplete multi-commit citation. Future work can ask the model to cite every retrieved commit that materially supports the answer.
