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
  |  lexical prefilter
  |  Gemini embeddings re-rank (optional)
  |  LangChain ChatGroq generation
  v
Answer + retrieved commits
```

GitHub is only called from the Next.js server layer. The browser never receives a GitHub installation token, and the backend service never needs direct GitHub credentials.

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
| `client/src/server/github/app.ts` | Added `listRepositoryCommits()`, `loadCommitFiles()`, and normalized commit types. |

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

---

## 4. Files modified

| File | Change |
| --- | --- |
| `client/src/features/dashboard/components/DashboardSidebar.tsx` | Added the `Git Commit Finding` navigation item and `GitCommitHorizontal` icon. |
| `client/src/features/git/components/GitWorkspace.tsx` | Added a `Find Commit` button that opens `/dashboard/commits?repo=<repoId>`. |
| `client/src/server/github/app.ts` | Added commit-history and commit-file helpers on top of the existing GitHub App client. |
| `api-gateway/src/app.js` | Registered `/api/commit`. |
| `llms-service/src/app.js` | Registered `/api/commit`. |

No PostgreSQL or MongoDB schema changes were required.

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
4. Picks up to **12 commits** to enrich with changed-file data:
   - commits whose messages lexically match the question
   - plus the newest 6 commits as a fallback
5. Calls GitHub's commit-detail endpoint for those SHAs:

```text
GET /repos/:owner/:name/commits/:sha
```

6. Adds the changed file names to the payload.
7. Forwards the question and commit history to:

```text
POST ${BACKEND_URL}/api/commit/query
```

8. Returns the AI answer and the commits used for it.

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

1. **Lexical prefilter**
   - The question is tokenized.
   - English stop words such as "where", "did", "implemented", and "code" are removed.
   - Commits are scored by occurrences of the remaining tokens in their message, author, and files.
   - The top 80 lexical matches plus the 20 newest commits form the candidate pool.

2. **Semantic re-rank (optional)**
   - The candidate commits are embedded with the existing RAG embedding helper:

```js
const { embedTexts, embedQuery, chat } = require('../rag/rag.llm');
```

   - The question is embedded and compared to the candidate vectors with cosine similarity.
   - The top 16 commits are selected for the prompt.

3. **Fallback**
   - If the embedding provider is unavailable or returns an unexpected number of vectors, the controller logs the failure and uses the lexical ranking instead. The request still succeeds.

### 6.3 Prompt

The selected commits are formatted as Markdown context:

```text
Commit #<short sha>
Date: ...
Author: ...
Message: ...
Files changed: ...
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
      "author": "...",
      "date": "...",
      "url": "https://github.com/...",
      "files": ["src/auth.ts"]
    }
  ],
  "scanned": 300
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
      "author": "...",
      "date": "...",
      "url": "...",
      "files": ["src/auth.ts"]
    }
  ]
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

---

