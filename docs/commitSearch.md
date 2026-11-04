# Git Commit Finding

A feature readme for the **Git Commit Finding** section in the ByteBin dashboard. It documents how the feature is implemented end to end, which files were added or changed, the request flow, the API contracts, configuration, and known limits.

---

## 1. What the feature does

The dashboard now has a **Git Commit Finding** page where a signed-in user can:

1. Connect GitHub through the existing GitHub App installation flow.
2. Pick one of their installed repositories and a branch.
3. Ask a natural-language question such as:
   - "Where did I implement authentication?"
   - "When was the dashboard added?"
   - "Which commit introduced the payments flow?"
4. ByteBin fetches that branch's commit history from GitHub.
5. The relevant commits are retrieved and passed to **LangChain `ChatGroq`**.
6. The AI answers with the matching commits, including:
   - short commit hash (`#abcdef1`)
   - date
   - author
   - commit message
   - changed files when available
   - the GitHub commit link
7. A **Recent commits** panel shows the latest commits for the selected repo and branch with its own internal scrollbar.

The page is available at:

```text
/dashboard/commits
```

The dashboard sidebar entry is:

```text
Git Commit Finding
```

There is also a **Find Commit** shortcut inside the repository workspace at:

```text
/dashboard/git/[repoId]
```

That button opens:

```text
/dashboard/commits?repo=<repoId>
```

and preselects the repository.

---

## 2. High-level architecture

```text
Browser
  |
  |  GET /api/github/repos
  |  GET /api/github/repos/:repoId/commits
  |  POST /api/github/repos/:repoId/commits/query
  v
Next.js route handlers (client/)
  |
  |  GitHub App installation token
  |  GET https://api.github.com/repos/:owner/:name/commits
  |  GET https://api.github.com/repos/:owner/:name/commits/:sha
  v
GitHub REST API
  |
  |  commits + question
  v
api-gateway  (POST /api/commit/query)
  |
  |  LLMS_SERVICE_URL
  v
llms-service (POST /api/commit/query)
  |
  |  BM25 lexical ranking
  |  persisted commit embeddings + vector ranking
  |  Reciprocal Rank Fusion
  |  LangChain ChatGroq generation
  v
Answer + retrieved commits
```

GitHub is only called from the Next.js server layer. The browser never receives a GitHub installation token, and the backend service never needs direct GitHub credentials.

The retrieval changes, evaluation harness, and measured results are documented in [`docs/commitSearchRetrieval.md`](./commitSearchRetrieval.md).

---

## 3. Files added

### Client UI

| File | Purpose |
| --- | --- |
| `client/src/app/dashboard/commits/page.tsx` | Dashboard route that renders the commit finder. |
| `client/src/features/commits/components/CommitFinder.tsx` | Full page UI: repo/branch selector, question box, AI answer, commit cards, recent commits panel, internal scrolling. |
| `client/src/features/commits/api/commits.ts` | Typed client calls for recent commits and commit queries. |

### Client API routes

| File | Purpose |
| --- | --- |
| `client/src/app/api/github/repos/[repoId]/commits/route.ts` | `GET` recent commit history for the selected branch. |
| `client/src/app/api/github/repos/[repoId]/commits/query/route.ts` | `POST` question: fetches GitHub history, enriches likely commits with changed files, forwards to the gateway, returns the AI answer. |

### GitHub server helpers

| File | Purpose |
| --- | --- |
| `client/src/server/github/app.ts` | Added `listRepositoryCommits()`, `loadCommitDetails()`, `loadCommitFiles()`, commit descriptions, changed-file stats, bounded diff summaries, and normalized commit types. |

### Gateway

| File | Purpose |
| --- | --- |
| `api-gateway/src/features/commit/commit.controller.js` | Proxies `/api/commit/query` to `llms-service`. |
| `api-gateway/src/features/commit/commit.route.js` | Gateway route with the `push` rate-limit scope. |

### LLM service

| File | Purpose |
| --- | --- |
| `llms-service/src/features/commit-finder/commit-finder.route.js` | Express route + Swagger documentation for `/api/commit/query`. |
| `llms-service/src/features/commit-finder/commit-finder.middleware.js` | Request validation. |
| `llms-service/src/features/commit-finder/commit-finder.controller.js` | Retrieval, prompt construction, LangChain/Groq call, response. |
| `llms-service/src/features/commit-finder/commit-search.js` | BM25 ranking, vector ranking, RRF fusion, sanitizing, embedding text, and retrieval config. |
| `llms-service/src/features/commit-finder/commit-embedding-store.js` | Persisted embedding cache (PostgreSQL + memory), cache-aware vector loading, batch writes. |

### Retrieval evaluation

| File | Purpose |
| --- | --- |
| `llms-service/eval/commit-search/cases.json` | Real questions and expected commit prefixes. |
| `llms-service/eval/commit-search/run.js` | Corpus export, retrieval modes, metrics, optional answer/judge evaluation. |
| `llms-service/test/commit-search.test.js` | Unit tests for sanitizing, BM25, vector ranking, RRF, embedding text, and config. |

---

## 4. Files modified

| File | Change |
| --- | --- |
| `client/src/features/dashboard/components/DashboardSidebar.tsx` | Added the `Git Commit Finding` navigation item and `GitCommitHorizontal` icon. |
| `client/src/features/git/components/GitWorkspace.tsx` | Added a `Find Commit` button that opens `/dashboard/commits?repo=<repoId>`. |
| `client/src/server/github/app.ts` | Added commit-history helpers, commit descriptions, changed-file stats, bounded diff summaries, and normalized commit types. |
| `client/src/app/api/github/repos/[repoId]/commits/query/route.ts` | Sends descriptions/diff summaries and passes retrieval metadata, usage, and cost through. |
| `client/src/features/commits/api/commits.ts` | Types for descriptions, diff summaries, retrieval metadata, usage, and cost. |
| `llms-service/src/lib/postgres.js` | Added the `commit_embeddings` table and startup schema creation. |
| `llms-service/src/features/rag/rag.llm.js` | Added `chatWithUsage()` so generation token usage can be reported. |
| `api-gateway/src/app.js` | Registered `/api/commit`. |
| `llms-service/src/app.js` | Registered `/api/commit`. |

The only schema change is `commit_embeddings`, which persists vectors keyed by repo and SHA so questions do not re-embed the same commits.

---

## 5. User flow in detail

### 5.1 Page load

`CommitFinder.tsx` calls:

```text
GET /api/github/repos
```

This is the existing GitHub connection endpoint. It returns the repositories available through the user's GitHub App installations.

The page then:

- Shows a "Connect GitHub first" state if the user has no installation.
- Shows a "No repositories available" state if installations exist but no repos are exposed.
- Otherwise selects the repository from `?repo=<repoId>` if present, or the first repo.
- Defaults the branch to the repository's `default_branch`.

### 5.2 Recent commits

When the repo or branch changes, the page calls:

```text
GET /api/github/repos/:repoId/commits?limit=30&branch=<branch>
```

The list is debounced by 350 ms, so typing a branch does not fire a request per keystroke.

The route:

1. Resolves the signed-in user from the bearer access token.
2. Loads the authorized `github_repos` row for that user.
3. Creates a fresh GitHub App installation token.
4. Calls GitHub:

```text
GET /repos/:owner/:name/commits?sha=<branch>&per_page=30&page=1
```

5. Normalizes each commit to the shape used by the UI.

### 5.3 Asking a question

The page sends:

```text
POST /api/github/repos/:repoId/commits/query
Content-Type: application/json
Authorization: Bearer <ByteBin access token>

{
  "question": "Where did I implement authentication?",
  "branch": "main"
}
```

The Next.js route:

1. Authenticates the user.
2. Verifies the repo belongs to that user.
3. Fetches up to **300 commits** from the branch (`3` pages of `100`).
4. Picks up to **12 commits** to enrich with commit-detail data:
   - commits whose messages lexically match the question
   - plus the newest 6 commits as a fallback
5. Calls GitHub's commit-detail endpoint for those SHAs:

```text
GET /repos/:owner/:name/commits/:sha
```

6. Adds the commit description, changed file names, additions/deletions, and a bounded diff summary to the payload.
7. Forwards the question and commit history to:

```text
POST ${BACKEND_URL}/api/commit/query
```

8. Returns the AI answer and the commits used for it, plus retrieval/usage/cost metadata.

The backend URL is the gateway (`http://localhost:8008` by default), not `llms-service` directly.

---

## 6. Retrieval and Groq generation

The core logic lives in:

```text
llms-service/src/features/commit-finder/commit-finder.controller.js
```

### 6.1 Input sanitizing

Each commit is normalized and bounded:

- `sha` is required.
- message is capped at 2,000 characters.
- description is capped at 1,000 characters.
- diff summary is capped at 1,000 characters.
- file list is capped at 40 files.
- author, date, and URL are stringified and bounded.
- Duplicate SHAs are removed.

The route rejects:

- missing `repo`
- missing or blank `question`
- questions longer than 4,000 characters
- missing or empty `commits`
- more than 500 commits

### 6.2 Retrieval

The commit history is the retrieval corpus. The controller uses a hybrid retrieval step:

1. **Sanitize and dedupe.** Each commit is normalized once, with bounded message, description, diff summary, and files.

2. **BM25 lexical ranking**
   - The question is tokenized.
   - English stop words such as "where", "did", "implemented", and "code" are removed.
   - Commits are scored by BM25 over the headline (3×), description (2×), changed files (2×), and bounded diff summary (1×).
   - The top 80 lexical matches plus the 20 newest commits form the candidate pool.

3. **Persisted vector ranking**
   - Candidate commits are embedded with the existing RAG embedding helper:

```js
const { embedTexts, embedQuery, chat } = require('../rag/rag.llm');
```

   - Vectors are loaded from PostgreSQL by `(repo, sha, model)`; only cache misses are embedded.
   - Embedding batches are persisted as they succeed, so a later failure does not discard earlier work.
   - The question is embedded once and compared to the candidate vectors with cosine similarity.

4. **Reciprocal Rank Fusion**
   - BM25 and vector rankings are fused with RRF (`k = 60`, equal weights by default).
   - The top 16 commits are selected for the prompt.

5. **Fallback**
   - If the embedding provider is unavailable or returns empty/unusable vectors, the controller logs the failure and uses the lexical ranking instead. The request still succeeds.
   - If the embedding cache read/write fails, the request still uses fresh vectors and logs the cache problem.

The retrieval response includes metadata: mode, timings, candidate counts, cache hits/misses/embedded, embedding tokens, and cost.

The eval harness and measured results are in [`docs/commitSearchRetrieval.md`](./commitSearchRetrieval.md).

### 6.3 Prompt

The selected commits are formatted as Markdown context:

```text
Commit #<short sha>
Date: ...
Author: ...
Message: <headline>
Description: <bounded commit body>
Files changed: ...
Diff summary: ...
Link: ...
```

The system prompt instructs the model to:

- use only the retrieved commits
- never invent hashes, dates, authors, files, or links
- cite each commit as `### Commit #<short sha> — <date>`
- include author, message, files, why it matches, and the GitHub link
- say plainly when no retrieved commit is relevant
- return clean Markdown

The model call uses the existing LangChain helper:

```js
const answer = await chat([
  { role: 'system', content: instructions },
  { role: 'user', content: userMessage },
]);
```

`chat()` is defined in `llms-service/src/features/rag/rag.llm.js` and uses:

```text
ChatGroq
model: GROQ_CHAT_MODEL or openai/gpt-oss-120b
temperature: 0.2
```

### 6.4 Response

The controller returns:

```json
{
  "success": true,
  "answer": "Markdown answer",
  "commits": [
    {
      "sha": "full sha",
      "shortSha": "abcdef1",
      "message": "...",
      "description": "...",
      "diffSummary": "src/auth.ts (+20/-2)",
      "author": "...",
      "date": "...",
      "url": "https://github.com/...",
      "files": ["src/auth.ts"]
    }
  ],
  "scanned": 300,
  "retrieval": {
    "mode": "hybrid-rrf",
    "milliseconds": 6,
    "embeddingMilliseconds": 4,
    "corpus": 300,
    "candidates": 100,
    "topK": 16,
    "bm25Candidates": 80,
    "newestCandidates": 20,
    "fusionK": 60,
    "weights": { "bm25": 1, "vector": 1 },
    "cache": { "hits": 80, "misses": 0, "embedded": 0, "hitRate": 1, "degraded": false },
    "embedding": { "model": "gemini-embedding-001", "estimatedTokens": 0 }
  },
  "usage": { "input_tokens": 2500, "output_tokens": 500 },
  "cost": {
    "currency": "USD",
    "embeddingTokens": 0,
    "chatInputTokens": 2500,
    "chatOutputTokens": 500,
    "embeddingUsd": 0,
    "chatInputUsd": 0.000375,
    "chatOutputUsd": 0.0003,
    "totalUsd": 0.000675
  }
}
```

---

## 7. API reference

### 7.1 `GET /api/github/repos`

Existing endpoint. Returns installations and repositories.

Response shape used by the commit finder:

```json
{
  "success": true,
  "connected": true,
  "repos": [
    {
      "id": "uuid",
      "full_name": "owner/name",
      "default_branch": "main",
      "private": false,
      "description": "..."
    }
  ]
}
```

### 7.2 `GET /api/github/repos/[repoId]/commits`

Query parameters:

| Name | Type | Default | Notes |
| --- | --- | --- | --- |
| `limit` | number | `30` | Clamped to `1..100`. |
| `branch` | string | repo default branch | Branch or ref to read. |

Response:

```json
{
  "success": true,
  "repo": { "...": "authorized repo row" },
  "branch": "main",
  "commits": [
    {
      "sha": "full sha",
      "shortSha": "abcdef1",
      "message": "full commit message",
      "headline": "first line",
      "authorName": "Author",
      "authorLogin": "login",
      "date": "2026-01-01T12:00:00Z",
      "url": "https://github.com/owner/name/commit/...",
      "files": []
    }
  ]
}
```

### 7.3 `POST /api/github/repos/[repoId]/commits/query`

Request:

```json
{
  "question": "Where did I implement authentication?",
  "branch": "main",
  "maxPages": 3
}
```

`maxPages` is optional and clamped to `1..3` (300 commits maximum).

Response:

```json
{
  "success": true,
  "answer": "Markdown answer",
  "repo": { "...": "authorized repo row" },
  "branch": "main",
  "scanned": 300,
  "truncated": true,
  "commits": [
    {
      "sha": "full sha",
      "shortSha": "abcdef1",
      "message": "...",
      "description": "...",
      "diffSummary": "src/auth.ts (+20/-2)",
      "author": "...",
      "date": "...",
      "url": "...",
      "files": ["src/auth.ts"]
    }
  ],
  "retrieval": { "...": "retrieval metadata" },
  "usage": { "...": "generation token usage" },
  "cost": { "...": "estimated embedding and generation cost" }
}
```

### 7.4 `POST /api/commit/query` (gateway and LLM service)

Gateway request is the same as the LLM-service request:

```json
{
  "repo": "owner/name",
  "question": "Where did I implement authentication?",
  "commits": [
    {
      "sha": "full sha",
      "shortSha": "abcdef1",
      "message": "...",
      "description": "...",
      "diffSummary": "src/auth.ts (+20/-2)",
      "author": "...",
      "date": "...",
      "url": "...",
      "files": ["src/auth.ts"]
    }
  ]
}
```

Validation:

- `repo` required
- `question` required, max 4,000 characters
- `commits` required, `1..500`

The gateway applies the existing `push` token-bucket scope to protect the LLM cost surface.

The LLM service returns the same `commits`, `retrieval`, `usage`, and `cost` fields shown in section 7.3.

---

## 8. UI behavior

### 8.1 Main column

`CommitFinder.tsx` contains:

- repository dropdown
- branch input
- question textarea
- example-question chips
- `Find Commit` button
- loading state
- error state
- AI answer card
- commit cards for the commits used in the answer

Commit cards link to the GitHub commit page in a new tab.

The answer renderer supports a small subset of Markdown:

- headings (`#`, `##`, `###`)
- bold (`**text**`)
- inline code
- bullet lists
- horizontal rules
- paragraphs

This avoids adding a full Markdown dependency while keeping the AI response readable.

### 8.2 Recent commits panel

The right-hand panel is intentionally self-contained:

- On wide screens it is sticky (`xl:sticky xl:top-[78px]`).
- Its height is capped:
  - `420px` on smaller screens
  - `calc(100dvh - 110px)` on `xl`
- Only the commit list scrolls, not the entire page.
- The list uses:
  - `overflow-y-auto`
  - `overscroll-contain`
  - `data-lenis-prevent`
  - `tabIndex={0}` for keyboard scrolling
  - `git-workspace-scroll` for a visible, draggable scrollbar

`data-lenis-prevent` is important because the app uses Lenis globally for smooth scrolling. Without it, wheel events over the list would be captured by Lenis and the page would scroll instead of the list.

The `git-workspace-scroll` class is defined in `client/src/app/globals.css`. The site hides scrollbars globally by default; this class restores a visible scrollbar for internal scroll areas.

The panel loads **30** recent commits so the internal scroll is actually useful.

---

## 9. Authentication and authorization

The commit finder is protected in three layers:

1. **Page access**
   - `/dashboard/*` is behind the existing dashboard shell and refresh-cookie presence check.
   - `DashboardShell` redirects unauthenticated users to `/login`.

2. **Next.js API routes**
   - `resolveAccessTokenUser(req)` validates the bearer access token and reloads the user.
   - `getAuthorizedRepo(userId, repoId)` verifies that the repo belongs to that user's GitHub App installation.

3. **Gateway and LLM service**
   - The gateway forwards the bearer token.
   - `llms-service` verifies the JWT and requires `type === "access"` before running the commit finder.

GitHub installation tokens are created only inside the Next.js server layer from `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY`. They are never sent to the browser.

---

## 10. Configuration

### Client

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | Server-side gateway URL. Falls back to `NEXT_PUBLIC_BACKEND_URL`. |
| `NEXT_PUBLIC_BACKEND_URL` | Public fallback; defaults to `http://localhost:8008` in local development. |
| GitHub App variables | Used by the existing GitHub App helpers: `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`. |

### Gateway

| Variable | Purpose |
| --- | --- |
| `LLMS_SERVICE_URL` | LLM service origin. Default: `http://localhost:8009`. |
| `JSON_BODY_LIMIT` | Request-body cap. Default: `10mb`. |
| `RATE_LIMIT_PUSH_IP` | Push-scope IP budget. |
| `RATE_LIMIT_PUSH_TOKEN` | Push-scope token budget. |

### LLM service

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Must match the access-token signing secret used by the client. |
| `GROQ_API_KEY` | Required for the generation step. |
| `GROQ_CHAT_MODEL` | Optional. Default: `openai/gpt-oss-120b`. |
| `GEMINI_API_KEY` | Optional but recommended; used for semantic commit retrieval. |
| `GEMINI_EMBED_MODEL` | Optional. Default: `gemini-embedding-001`. |
| `COMMIT_SEARCH_MODE` | Optional. `hybrid` (default), `vector`, or `bm25`. |
| `COMMIT_BM25_K1` / `COMMIT_BM25_B` | Optional. BM25 saturation and length normalization. Defaults `1.2` / `0.75`. |
| `COMMIT_BM25_RANK_LIMIT` | Optional. BM25 candidates for fusion. Default `80`. |
| `COMMIT_NEWEST_CANDIDATES` | Optional. Newest commits added to the candidate pool. Default `20`. |
| `COMMIT_RETRIEVAL_LIMIT` | Optional. Commits passed to generation. Default `16`. |
| `COMMIT_RRF_K` | Optional. RRF rank constant. Default `60`. |
| `COMMIT_BM25_WEIGHT` / `COMMIT_VECTOR_WEIGHT` | Optional. RRF weights. Defaults `1` / `1`. |
| `COMMIT_EMBED_BATCH_SIZE` | Optional. Commits embedded per provider call. Default `32`. |
| `COMMIT_EMBED_PRICE_PER_MTOK` | Optional. Embedding price for cost estimates. Default `0.15`. |
| `GROQ_INPUT_PRICE_PER_MTOK` / `GROQ_OUTPUT_PRICE_PER_MTOK` | Optional. Generation prices for cost estimates. Defaults `0.15` / `0.60`. |

If `GEMINI_API_KEY` is missing or the embedding call fails, commit search still works using lexical ranking. If `GROQ_API_KEY` is missing, the generation call fails.

See [`docs/commitSearchRetrieval.md`](./commitSearchRetrieval.md) for the full tuning and eval reference.

---

## 11. Running locally

Start the pieces the feature depends on:

```bash
# terminal 1: LLM service
cd llms-service
npm run dev

# terminal 2: API gateway
cd api-gateway
npm run dev

# terminal 3: client
cd client
npm run dev
```

Then:

1. Open `http://localhost:3000/dashboard/git`.
2. Connect GitHub and install the ByteBin GitHub App on at least one repository.
3. Open `http://localhost:3000/dashboard/commits`.
4. Select a repository and branch.
5. Ask a question.

You can also open the feature from a repository workspace with **Find Commit**.

---

## 12. Verification

Useful checks after changing this feature:

```bash
cd client
npm run typecheck
npm run build
npx eslint src/features/commits src/app/dashboard/commits "src/app/api/github/repos/[repoId]/commits"
```

Backend syntax checks:

```bash
cd llms-service
node --check src/features/commit-finder/commit-finder.controller.js
node --check src/features/commit-finder/commit-finder.middleware.js
node --check src/features/commit-finder/commit-finder.route.js
node --check src/features/commit-finder/commit-search.js
node --check src/features/commit-finder/commit-embedding-store.js
npm test

cd ../api-gateway
node --check src/features/commit/commit.controller.js
node --check src/features/commit/commit.route.js
```

Retrieval quality/cost check:

```bash
cd llms-service
node eval/commit-search/run.js --store db --reset-cache --modes hybrid --repeats 2
node eval/commit-search/run.js --store db --modes hybrid --repeats 1 --answers --judge
```

The first command measures cold and warm retrieval quality; the second adds answer citation/judge metrics. Results are written to `llms-service/eval/commit-search/last-run.json`.

The client production build should list:

```text
/api/github/repos/[repoId]/commits
/api/github/repos/[repoId]/commits/query
/dashboard/commits
```

---

## 13. Limits and known behavior

- **Latest window only:** the query route scans at most 300 commits per request (`3 pages × 100`). Older commits are not searched unless the page/window is increased.
- **File enrichment is bounded:** only up to 12 likely commits get commit-detail data. Commit messages and dates are still available for all scanned commits. Diff summaries are bounded to 5 files, 700 characters, 4 lines per file, and 120 characters per line.
- **Persisted embeddings:** commit vectors are cached in PostgreSQL by `(repo, sha, model)`. A commit is embedded once and reused across questions; new commits are embedded on first use. Candidate batches are persisted as they succeed.
- **Candidate pool is bounded:** top 80 BM25 plus the 20 newest commits. A commit outside that pool cannot be recovered by vector ranking.
- **Cold-start cost:** the first question for a repository pays the embedding latency and tokens for the candidate pool; later questions reuse the cache.
- **Single-turn:** the current implementation does not keep conversation history for commit questions. Each question is independent.
- **Answer quality depends on commit messages:** if commit messages are vague (for example, "update"), lexical and semantic matching has less signal. Changed files and diff summaries help when they are available.
- **Backend dependency:** the UI cannot produce an AI answer unless the gateway and `llms-service` are running and `GROQ_API_KEY` is configured.
- **Rate limits:** the gateway's `push` scope limits requests; GitHub App installation tokens are subject to GitHub's API rate limits. Gemini's free embedding tier allows about 100 items per minute, and Groq's free generation tier is token-per-minute limited. The eval harness retries with backoff; production should use paid quotas or a smaller batch/context.

Measured cold/warm, lexical/vector/hybrid, and answer-quality results are in [`docs/commitSearchRetrieval.md`](./commitSearchRetrieval.md).

---

## 14. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| "Connect GitHub first" | No GitHub App installation for the user. | Connect GitHub from `/dashboard/git` and install the app on a repo. |
| "No repositories available" | Installation exists but no repositories are exposed. | Update the installation's repository access in GitHub. |
| "Repository not found" | The `github_repos` row is stale or belongs to another user. | Reconnect GitHub and reload. |
| "Could not reach the commit finder service" | Gateway or `llms-service` is down, or `BACKEND_URL` is wrong. | Start both services and check `BACKEND_URL` / `LLMS_SERVICE_URL`. |
| "commit query failed" | Missing `GROQ_API_KEY`, Groq error, or embedding failure plus no fallback. | Check `llms-service` logs and environment variables. |
| Commit list does not scroll | Lenis is capturing wheel events. | Keep `data-lenis-prevent` on the recent-commits scroll container. |
| Scrollbar is not visible | The site hides scrollbars globally. | Keep the `git-workspace-scroll` class on the internal scroll container. |
| No relevant commits found | The feature is outside the latest 300 commits, or commit messages are vague. | Increase `maxPages` (up to 3) or improve commit messages. |

---

## 15. Summary

The Git Commit Finding feature adds a dashboard section that:

- uses the existing GitHub App connection and authorization helpers
- fetches real commit history from GitHub on the server
- enriches likely commits with descriptions, changed files, and bounded diff summaries
- forwards the history to a gateway-protected LangChain/Groq endpoint
- retrieves relevant commits with BM25, persisted embeddings, vector similarity, and RRF fusion
- caches commit vectors in PostgreSQL so repeat questions do not re-embed the same commits
- returns a readable commit-level answer with retrieval, usage, and cost metadata
- keeps the recent-commits panel independently scrollable so the page does not grow with commit count
