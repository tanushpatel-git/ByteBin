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

