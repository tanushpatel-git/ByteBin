# ByteBin docs

Reference documentation for the ByteBin client, its auth/session layer, the Library and code viewer, connections (Seeking Control), notifications, and the GitHub/Git Control features.

## Start here

| Document | What it covers |
|---|---|
| [Vercel deployment README](./README-vercel-deployment.md) | Monorepo deployment setup, service bindings, Kafka Daemon, required variables, and free-tier limits. |
| [`seeking-control-workflow.md`](./seeking-control-workflow.md) · [`.mmd`](./seeking-control-workflow.mmd) | Merchant-code lookup, connection requests, shared libraries, and per-repo visibility (Seeking Management). |
| [`library-repos-and-code-ids.md`](./library-repos-and-code-ids.md) | Postgres ↔ Mongo repo model, code ids, sub repos, library list, delete flow, and the code viewer. |
| [`AUTH_REFRESH_ME.md`](./AUTH_REFRESH_ME.md) | Access/refresh token model and how `/api/auth/refresh`, `/api/auth/me`, and session rotation behave. |
| [`codeflow.auth.md`](./codeflow.auth.md) | Route → file map, server/client auth building blocks, and every auth flow end to end. |
| [`rate-limiting-and-concurrent-refresh.md`](./rate-limiting-and-concurrent-refresh.md) | Token-bucket limits and concurrency-safe single-use refresh rotation. |
| [`notification-workflow.md`](./notification-workflow.md) · [`.mmd`](./notification-workflow.mmd) · [brief](./notification-brief.mmd) | Per-user notifications, the 30-day prune, and the bell/modal/page UI. |
| [`commitSearch.md`](./commitSearch.md) | Git Commit Finding: connect GitHub, pick a repo/branch, ask natural-language questions. |
| [Tlux assistant architecture](./tlux-assistant-architecture.mmd) | Tlux chat, model context and tools, saved conversation reads, and the Kafka → PostgreSQL history pipeline. |
| [`commitSearchRetrieval.md`](./commitSearchRetrieval.md) | Retrieval internals and measurements behind Git Commit Finding. |
| [`gitControle.md`](./gitControle.md) · [architecture](./git-control-architecture.mmd) · [push workflow](./github-direct-push-workflow.mmd) | GitHub App connection, repo browser, workspace, and direct push. |
| [`delete-repo-codeflow.md`](./delete-repo-codeflow.md) | Four-layer delete flow: Next.js BFF → api-gateway → file-service → MongoDB. |

## Recent changes

### Seeking Management (per-repo visibility)

- New `repo_access` table: `(project_id, viewer_id)` primary key, `allowed boolean NOT NULL DEFAULT true`, `updated_at`, plus a `viewer_id` index.
- A repo is visible by default; only `allowed = false` hides it. The owner always sees their own repos.
- New endpoints:
  - `GET /api/connections/viewers` → `listAcceptedViewers(ownerId)`.
  - `GET /api/repo/access?viewerId=…` → `getRepoAccessForViewer(ownerId, viewerId)` → `{ connected, repos }`.
  - `PATCH /api/repo/access` `{ viewerId, projectId, allowed }` → `setProjectAccess` → `{ connected, updated }`.
- Visibility is enforced server-side in both `listLibraryProjectsForUser` and `findProjectByIdForViewer`, so a hidden repo is absent from the Library and its `/code/:projectId` route returns `404`.
- New UI tab **Seeking Management** in `SeekingControlPanel`, backed by `SeekingManagementPanel` and `useSeekingManagement`.

### DB-call consolidation

Several paths that used multiple round trips now use a single query:

- Library list and code viewer: accepted-connection + visibility checks folded into the project read.
- Repo access read/write: connection check, repo read, and upsert folded into one statement.
- Connection lookup: profile + existing request via `LEFT JOIN`.
- Connection create: target resolution, self check, insert/reopen, and outcome in one CTE.
- Connection list: both directions via `UNION ALL`.
- Notifications: the 30-day prune is a data-modifying CTE inside list/create.
- Active sessions: the "current device" flag is computed in the query (`COALESCE(token_hash = $2, false)`), so listing is one round trip.

## Conventions used in these docs

- All routes live under `client/src/app/api` and are Next.js route handlers.
- Every authenticated route resolves the caller from the bearer access token; identity is never taken from the request body.
- Server-only modules import `"server-only"`; secrets never reach the browser.
- PostgreSQL owns account/repo identity; MongoDB owns repo content; Upstash Redis caches read-through results.
