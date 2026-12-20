# Git Control and GitHub integration

This guide documents the Git Control feature built in ByteBin: how a ByteBin user connects a GitHub App, how installations and repositories are loaded, how the repository browser reads files, how the workspace layout scrolls, how disconnect works, which files implement each behavior, and which pieces remain unfinished.

## Contents

1. [Feature status](#feature-status)
2. [End-to-end flow](#end-to-end-flow)
3. [Architecture diagram](#architecture-diagram)
4. [Detailed implementation by file](#detailed-implementation-by-file)
5. [GitHub connection and authentication](#github-connection-and-authentication)
6. [Repository discovery and file browsing](#repository-discovery-and-file-browsing)
7. [Fixed workspace and scrolling](#fixed-workspace-and-scrolling)
8. [Disconnecting GitHub](#disconnecting-github)
9. [Database records](#database-records)
10. [Live preview with Vercel Sandbox](#live-preview-with-vercel-sandbox)
11. [GitHub App configuration](#github-app-configuration)
12. [Current limitations and legacy routes](#current-limitations-and-legacy-routes)
13. [Validation performed](#validation-performed)

## Feature status

| Capability | Status | What it does |
|---|---|---|
| Connect GitHub | Implemented | Starts a GitHub App installation flow and links the returned installation to the signed-in ByteBin user. |
| List repositories | Implemented | Reads repositories available to linked installations and displays metadata in Git Control. |
| Browse repository files | Implemented | Loads the selected repository’s default-branch tree and supports path search. |
| Read file content | Implemented | Loads a selected text file from GitHub into the code pane. |
| Large tree handling | Implemented | Detects GitHub recursive-tree truncation and walks directories separately to complete the file list. |
| Independent scrolling | Implemented | Keeps the repository dashboard fixed and scrolls files, code, and AI conversation within their own panes. Wheel input and draggable visible scrollbar thumbs are supported. |
| Disconnect GitHub | Implemented | After confirmation, revokes linked GitHub App installations and clears ByteBin installation/repository records. |
| AI repository edits | Implemented | The assistant can answer with RAG context or propose a file change; the user reviews a diff and stages the approved content. |
| Commit/push to GitHub | Implemented | Staged files are committed through the GitHub API on the selected branch. |
| Live preview | Implemented (MVP) | Clones the connected repo into Vercel Sandbox, installs dependencies, starts Vite on 5173 and optional Express on 5000, and streams the preview into an iframe. |

The workspace is no longer read-only: it can read and stage edits, push commits, and run an isolated live preview. Pull requests, multi-project management, and an online editor remain future work.

## End-to-end flow

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as ByteBin Git Control
  participant API as ByteBin API
  participant DB as ByteBin database
  participant GH as GitHub App and API
  participant Sandbox as Vercel Sandbox

  User->>UI: Select Connect GitHub
  UI->>API: GET /api/github/auth
  API->>API: Create signed state for ByteBin user
  API-->>UI: GitHub installation URL and state
  UI->>GH: Open installation page
  User->>GH: Approve app and choose repositories
  GH->>API: GET /api/github/install?installation_id=...&state=...
  API->>API: Verify signed state and expiry
  API->>GH: GET installation details using App JWT
  GH-->>API: Account and installation metadata
  API->>DB: Upsert github_installations record
  API-->>UI: Redirect to /dashboard/git?github=connected

  UI->>API: GET /api/github/repos
  API->>GH: Create installation token; list installed repositories
  GH-->>API: Repository metadata
  API->>DB: Upsert github_repos metadata
  API-->>UI: Connected state and repository cards

  User->>UI: Open a repository
  UI->>API: GET /api/github/repos/:repoId/tree
  API->>DB: Confirm repo belongs to user installation
  API->>GH: Read branch tree using installation token
  GH-->>API: Tree entries (or truncated marker)
  opt GitHub marks recursive response truncated
    API->>GH: Read directory trees in batches
    GH-->>API: Remaining directory entries
  end
  API-->>UI: Full file path list
  User->>UI: Select a file
  UI->>API: GET /api/github/repos/:repoId/file?path=...
  API->>GH: Read file content using installation token
  GH-->>API: Base64 file content
  API-->>UI: Decoded text for code pane

  User->>UI: Open Preview and press Start
  UI->>API: POST /api/git-workspace/:repoId/preview {branch}
  API->>DB: Insert git_preview_sessions (status=creating)
  API-->>UI: Session id and creating status (no install wait)
  API->>Sandbox: Create named sandbox, clone repo with installation token
  Sandbox-->>Sandbox: Inspect package.json/.env, npm install, start dev servers
  API->>DB: Update status, preview URLs, redacted logs
  UI->>API: GET /api/git-workspace/:repoId/preview?sessionId=... (poll)
  API-->>UI: Session status and logs
  UI->>Sandbox: Render previewUrl in sandboxed iframe
```

## Architecture diagram

```mermaid
flowchart LR
  subgraph Browser[ByteBin browser UI]
    CP[GitControlPanel<br/>connect, status, repos, disconnect]
    GW[GitWorkspace<br/>file search and code display]
    SHELL[DashboardShell and Sidebar<br/>fixed repo-page layout]
    CSS[git-workspace-scroll<br/>visible scrollbars]
  end

  subgraph Routes[Next.js API routes]
    AUTH[GET /api/github/auth]
    INSTALL[GET /api/github/install]
    REPOS[GET /api/github/repos]
    TREE[GET /api/github/repos/:repoId/tree]
    FILE[GET /api/github/repos/:repoId/file]
    DISCONNECT[DELETE /api/github/disconnect]
    AI[POST /api/git-workspace/:id/ai/chat]
    PUSH[POST /api/git-workspace/:id/push]
    PREVIEW[POST/GET/DELETE /api/git-workspace/:id/preview]
  end

  subgraph Services[Server and storage]
    APP[server/github/app.ts<br/>App JWT, installation tokens,<br/>repository operations]
    RUNNER[server/preview/projectRunner.ts<br/>sandbox lifecycle and log capture]
    CFG[server/preview/projectConfig.ts<br/>layout detection, env allowlist]
    DB[(github_installations<br/>github_repos<br/>git_preview_sessions etc.)]
    GH[GitHub App API]
    SB[Vercel Sandbox<br/>clone, npm install, Vite + Express]
  end

  CP --> AUTH
  GH --> INSTALL
  CP --> REPOS
  GW --> TREE
  GW --> FILE
  CP --> DISCONNECT
  GW --> AI
  GW --> PUSH
  GW --> PREVIEW
  AUTH --> APP
  INSTALL --> APP
  REPOS --> APP
  TREE --> APP
  FILE --> APP
  DISCONNECT --> APP
  PREVIEW --> RUNNER
  RUNNER --> CFG
  RUNNER --> APP
  RUNNER --> DB
  RUNNER --> SB
  SB --> GH
  APP --> DB
  APP --> GH
  GW --> SHELL
  GW --> CSS
```

## Detailed implementation by file

### Git Control page and repository list

| File | Responsibility |
|---|---|
| `client/src/app/dashboard/git/page.tsx` | Route entry for `/dashboard/git`; renders `GitControlPanel`. |
| `client/src/features/git/components/GitControlPanel.tsx` | Calls the repository API when mounted; shows loading, connection state, callback messages, repository cards, Connect, and Disconnect controls. Clicking a card routes to `/dashboard/git/:repoId`. |
| `client/src/features/git/api/github.ts` | Small API helper functions for starting a connection, fetching repositories, reading workspace files, requesting AI edits, and requesting pushes. The current `GitWorkspace` uses the active GitHub tree/file API routes directly. |

The connect handler requests `/api/github/auth`, checks that the returned URL belongs to `https://github.com/apps/`, and navigates the browser to GitHub. It shows an error toast when configuration or the API call fails.

The list view treats the API's `connected` field as the source of truth. After returning from GitHub, the `github` query value is translated into user-facing status messages such as connected, approval requested, incomplete setup, or callback error.

### GitHub installation API routes

| Route file | HTTP behavior | Responsibility |
|---|---|---|
| `client/src/app/api/github/auth/route.ts` | `GET /api/github/auth` | Authenticates the ByteBin user, reads `GITHUB_APP_NAME`, creates signed install state, and returns GitHub’s `/apps/{slug}/installations/new` URL. Returns 503 if the GitHub App slug is missing. |
| `client/src/app/api/github/install/route.ts` | `GET /api/github/install` | The GitHub App Setup URL callback. Reads `installation_id`, `state`, and `setup_action`; handles invalid state/missing ID and approval requests; otherwise saves the installation and redirects to Git Control. |
| `client/src/app/api/github/repos/route.ts` | `GET /api/github/repos` | Authenticates the ByteBin user, fetches/syncs repository metadata, and returns `{ success, connected, repos }`. |
| `client/src/app/api/github/disconnect/route.ts` | `DELETE /api/github/disconnect` | Authenticates the ByteBin user and calls the installation revocation service. |
| `client/src/app/api/github/callback/route.ts` | `GET /api/github/callback` | Legacy redirect only. It does not save an installation. Do not configure this as the Setup URL. |

Every active installation/repository API route uses `resolveAccessTokenUser` from `client/src/server/auth/request.ts` so that a browser request is tied to a signed-in ByteBin account.

### GitHub server service

`client/src/server/github/app.ts` is server-only and contains the GitHub App and repository operations:

1. **Configuration:** reads `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` from the server environment. It converts escaped `\\n` sequences in the key into actual line breaks.
2. **State creation:** `createInstallState(userId)` creates a JSON payload with the ByteBin user ID, a random nonce, and an expiry ten minutes in the future. It base64url encodes the payload and signs it with HMAC-SHA256 using ByteBin’s `JWT_SECRET`.
3. **State verification:** `verifyInstallState(state)` verifies the HMAC with a timing-safe comparison, parses the payload, checks the user ID and expiry, and returns the associated ByteBin user ID only when valid.
4. **App JWT:** `appJwt()` signs a short-lived RS256 JSON Web Token using the GitHub App ID and private key. The token is used for app-level endpoints, such as installation details and installation deletion.
5. **GitHub HTTP client:** `github<T>()` sends requests to `https://api.github.com` with a bearer token, GitHub’s JSON accept header, API version header, and `User-Agent: ByteBin`. Failed responses become `GitHubApiError` values with the HTTP status. HTTP 204 is handled without trying to parse a JSON body.
6. **Installation linking:** `saveInstallation(userId, installationId)` reads installation/account details with an App JWT and upserts the row in `github_installations`.
7. **Installation access token:** `installationToken(installationId)` requests a short-lived access token from GitHub. The code requests a token when needed and does not persist that token in the user-facing workflow.
8. **Repository list:** `listUserRepositories(userId)` requests tokens for the user’s saved installations, pages through repository results in groups of 100, upserts repository metadata into `github_repos`, and returns the cached repository rows attached to that user’s installations. If GitHub returns 404 for an installation, the stale installation row is removed.
9. **Access checks:** `getAuthorizedRepo(userId, repoId)` only returns a repository if it belongs to an installation linked to that ByteBin user.
10. **Tree loading:** `loadRepositoryTree(userId, repoId, branch?)` checks authorization, requests the branch’s recursive tree, and returns blob paths. If GitHub sets `truncated: true`, the service walks non-recursive directory trees in batches of 20 and rebuilds full paths.
11. **File reading:** `readRepositoryFile(userId, repoId, path, branch?)` checks repository ownership, encodes each path segment, requests GitHub Contents API, requires base64 encoding, rejects files larger than 1 MB, and decodes the text.
12. **Disconnect:** `disconnectUserInstallations(userId)` requests deletion of each linked GitHub installation with an App JWT, then deletes its local row. A GitHub 404 is treated as already uninstalled so ByteBin can still remove a stale local record. Other errors stop the operation and are returned through the route error handler.

### Repository workspace and read-only code view

| File | Responsibility |
|---|---|
| `client/src/app/dashboard/git/[repoId]/page.tsx` | Reads the dynamic repository ID and renders `GitWorkspace`. |
| `client/src/features/git/components/GitWorkspace.tsx` | Loads tree data, displays file paths, filters them by search text, reads a selected file, and renders the code and assistant panes. |
| `client/src/app/api/github/repos/[repoId]/tree/route.ts` | Authenticates, calls `loadRepositoryTree`, and returns the repository plus file entries. |
| `client/src/app/api/github/repos/[repoId]/file/route.ts` | Authenticates, rejects empty/absolute/traversal paths, calls `readRepositoryFile`, and returns content. |

The workspace lists paths as a flat, scrollable list (for example, `frontend/src/App.jsx`) rather than rendering an expandable folder tree. The search box matches any substring of the full file path, case-insensitively, so searches like `frontend/` or `App.jsx` narrow the list. The file count is displayed above the list.

When a file is selected, the workspace requests the file endpoint with its path and the repository’s default branch. The content pane displays the text. The current code view is a plain text preview; syntax highlighting and editing are not yet connected.

### Live preview implementation

| File | Responsibility |
|---|---|
| `client/src/server/preview/projectRunner.ts` | Creates the DB row, applies quota guards, creates/deletes Vercel Sandboxes, streams command logs, and updates session status/URLs. |
| `client/src/server/preview/projectConfig.ts` | Validates GitHub URLs/branches, parses an allowlisted subset of a project `.env`, detects `client`/`server` and `frontend`/`backend` layouts, and redacts secrets from logs. |
| `client/src/server/preview/preview-session.repository.ts` | Stores preview sessions, expires stale rows, enforces the active/creation limits in one transaction, and appends bounded logs. |
| `client/src/app/api/git-workspace/[workspaceId]/preview/route.ts` | `POST` starts/resumes, `GET` polls status, `DELETE` stops and deletes the sandbox. |
| `client/src/features/git/components/GitWorkspace.tsx` | Preview button, status/log panel, iframe, refresh, and stop controls. |

### API route details for repository reads

| Method and route | Success result | Errors/limits |
|---|---|---|
| `GET /api/github/repos` | `{ success: true, connected: boolean, repos: [...] }` | Requires ByteBin authentication and a configured GitHub App. |
| `GET /api/github/repos/:repoId/tree` | `{ success: true, repo, files: [{ path, sha, size }] }` | 404 if the repository is not linked to this user; GitHub/API errors go through `serverError`. Optional `branch` query parameter selects a branch. |
| `GET /api/github/repos/:repoId/file?path=…&branch=…` | `{ success: true, content }` | 400 for empty, absolute, or `..` path segments; 404 for an unauthorized/unknown repository; binary/non-base64 or larger-than-1-MB files cannot be previewed. |
| `DELETE /api/github/disconnect` | `{ success: true }` | Requires ByteBin authentication. GitHub revocation errors are returned; already-removed GitHub installations are cleaned up as stale local links. |
| `POST /api/git-workspace/:repoId/preview` | `{ success: true, started, session }` | Requires auth and repo authorization. Returns immediately; clone/install/start continue via `after()`. 429 when a quota is reached. |
| `GET /api/git-workspace/:repoId/preview?sessionId=…` | `{ success: true, session }` | Polls status/log/URL fields; `session` is `null` when no live preview exists. |
| `DELETE /api/git-workspace/:repoId/preview?sessionId=…` | `{ success: true, session }` | Deletes the named sandbox and marks the row stopped. |

### AI edit and push surfaces

The workspace's assistant and publishing controls are connected:

- `client/src/features/git/components/GitWorkspace.tsx`: can index the repo for RAG, ask questions, review a proposed file edit in a diff, stage the approved content, and push staged files.
- `client/src/app/api/git-workspace/[workspaceId]/ai/chat/route.ts`: authenticated assistant endpoint used by the workspace.
- `client/src/app/api/git-workspace/[workspaceId]/push/route.ts`: authenticated route that creates blobs, a tree, and a commit on the selected branch through the GitHub API.
- `client/src/server/db/schema.ts`: defines `git_workspaces`, `git_ai_sessions`, and `git_push_history` for the workspace/edit/push workflow.
- `client/src/features/git/api/github.ts`: small helpers for the AI and push endpoints.

The GitHub App needs Contents read/write permission for publishing. Browsing uses read access; pushes use the installation token on the server.

### Fixed layout, visible scrollbars, and wheel behavior

| File | Behavior |
|---|---|
| `client/src/features/dashboard/components/DashboardShell.tsx` | Detects repository workspace routes; fixes the dashboard app to viewport height and prevents whole-page scrolling on those routes. |
| `client/src/features/dashboard/components/DashboardSidebar.tsx` | Fits the dashboard sidebar to the viewport on repository workspace routes instead of applying its normal minimum height. |
| `client/src/features/git/components/GitWorkspace.tsx` | Gives file list, code view, and assistant messages separate overflow containers. The file list and code pane handle wheel events directly, prevent those events from scrolling the outer page, clamp each scroll delta, and keep horizontal wheel movement within the pane. |
| `client/src/app/globals.css` | Normally hides site scrollbars. The `.git-workspace-scroll` class overrides that behavior with thin, visible scrollbars and styled tracks/thumbs for the file and code panes. |

The scrollbar thumb can be dragged. Wheel input over the file list moves the file paths; wheel input over the code moves the selected file content. The dashboard header, workspace toolbar, and other panes stay in place.

### Database schema

`client/src/server/db/schema.ts` defines the GitHub and future workspace records:

| Table | Purpose and relationships |
|---|---|
| `github_installations` | Links a ByteBin `user_id` to a GitHub `installation_id` and account metadata. The `(user_id, installation_id)` pair is unique. |
| `github_repos` | Stores GitHub repository ID, name, owner, privacy, default branch, description, language, and URLs. Belongs to an installation; repository ID is unique per installation. |
| `git_workspaces` | Reserved for an isolated edit workspace, including branch/base commit/status. Current browse UI does not depend on this table. |
| `git_ai_sessions` | Reserved for AI prompts, proposed changes, and edit lifecycle status. Current AI endpoint does not create these records. |
| `git_push_history` | Records branch, commit, and push status history for staged changes. |
| `git_preview_sessions` | One row per live preview: sandbox name, branch, status, public URLs, project root, bounded redacted logs, error, and expiry. A partial unique index permits only one active preview per user/repo. |

The repository and workspace references use `ON DELETE CASCADE` where defined. Deleting an installation row therefore removes its cached repository rows and related workspace/session/history rows associated through those foreign keys.

## GitHub connection and authentication

### Installation sequence

1. A signed-in user presses **Connect GitHub** in `GitControlPanel`.
2. The UI calls `GET /api/github/auth` using ByteBin’s API client.
3. The route authenticates the ByteBin account and checks `GITHUB_APP_NAME`.
4. The server creates the signed, expiring state value and constructs `https://github.com/apps/{slug}/installations/new?state=...`.
5. The browser navigates to GitHub. The user selects the account and repository scope, then approves the installation.
6. GitHub calls the configured Setup URL with `installation_id`, `state`, and potentially `setup_action`.
7. `/api/github/install` verifies state. If GitHub returned `setup_action=request`, it redirects with `github=approval-requested`; if state or installation ID is absent/invalid, it redirects with `github=setup-incomplete`.
8. For a valid installation, the route loads installation/account metadata using a GitHub App JWT and saves it to the database. It redirects to `/dashboard/git?github=connected`.
9. The Git Control client reloads `/api/github/repos`, displays linked repositories, and shows a success message.

If the installation save throws, the callback logs the failure on the server and redirects with `github=callback-error`.

### State and token boundaries

- The signed installation state associates the GitHub callback with the ByteBin user who initiated the flow; the callback does not trust an unsigned user ID from the browser.
- The state signature uses HMAC-SHA256 and `JWT_SECRET`; signature comparison is timing-safe, and the payload expires after ten minutes.
- The GitHub App private key stays on the server and is used to sign App JWTs. It is never sent to the browser.
- Installation access tokens are used by the server for repository calls; the browser calls ByteBin API routes rather than GitHub directly with those tokens.
- Repository routes resolve the ByteBin user and check the repository is attached to that user’s linked installation before reading it.
- This is GitHub App installation authorization, not a GitHub OAuth login/code exchange. User OAuth is not needed for the implemented repository browser.

## Repository discovery and file browsing

### Repository list

`GET /api/github/repos` calls `listUserRepositories(userId)`:

1. Reads the user’s saved installation IDs from `github_installations`.
2. Requests a short-lived installation token for each installation.
3. Requests the Installation Repositories endpoint, paging with 100 repositories per page until fewer than 100 are returned.
4. Upserts each result into `github_repos`.
5. Returns repository cache rows linked to the user’s installations, ordered by repository full name.

When an installation token/API call returns a GitHub 404, the implementation treats the installation as stale, deletes that installation row, and continues. GitHub remains the authority on whether an installation token can access repository data.

### Tree loading

The tree route accepts a repository database ID and optional branch query. `loadRepositoryTree` looks up the repository and installation together for the current user, requests a token, then calls GitHub’s Git Trees API recursively for the default branch (or requested branch).

The normal result contains files whose Git tree entry type is `blob`; entries are returned with path, SHA, and optional size. If GitHub marks the recursive response `truncated`, the service ignores the partial file list and falls back to fetching each tree object non-recursively. Directory tree entries are queued and fetched in batches of 20; blob paths are rebuilt by prefixing their parent directory. This avoids silently showing only the prefix of a very large tree.

### File reads and path safety

The file route:

- Requires a valid ByteBin access-token user.
- Requires a non-empty repository path.
- Rejects paths beginning with `/` and any path containing a `..` segment.
- Uses the authorized repository record to find its installation and fetch an installation token.
- Encodes every path segment separately before requesting GitHub Contents API.
- Requires a base64 response and rejects files over 1 MB before decoding to UTF-8 text.

It does not download a local checkout. Each file preview is a server-to-GitHub read request followed by a response to the browser.

## Fixed workspace and scrolling

Repository pages use a fixed dashboard layout rather than allowing the overall document to grow with the file list or code content:

1. `DashboardShell` identifies `/dashboard/git/:repoId` pages (excluding the separate `/dashboard/git/idea` route), fixes the app height to the dynamic viewport, and hides outer overflow.
2. It fixes the dashboard grid to the viewport space beneath the main header and constrains the main content area.
3. `DashboardSidebar` uses a matching viewport height and removes its normal minimum height for the workspace route.
4. `GitWorkspace` reserves viewport height for the dashboard header and padding, then uses a flex column for its toolbar and content area.
5. The file list, code view, and AI conversation each have their own overflow area. Their headers/input controls remain visible while those areas scroll.
6. The file list and code pane use `.git-workspace-scroll` to show a custom-colored native scrollbar; wheel and drag behavior stay native to each pane.
7. A wheel handler on the file list and editor routes wheel deltas into that pane, prevents the event from scrolling the outer page, and clamps movement to that pane’s content bounds.

The code pane supports both vertical and horizontal scrolling when content requires it. The file list supports vertical scrolling. On narrower viewports, dashboard layout breakpoints adjust available height and hide the dashboard navigation sidebar at its existing mobile breakpoint.

## Disconnecting GitHub

The **Disconnect GitHub** button appears when the repository API reports a linked installation. It is not an immediate click-through: the browser asks the user to confirm that the GitHub App will be uninstalled from every connected GitHub account and its authorized repository access revoked.

After confirmation:

1. The client calls `DELETE /api/github/disconnect` and disables the button while the request runs.
2. The route authenticates the current ByteBin user.
3. `disconnectUserInstallations` loads that user’s installation records.
4. For each installation, the service calls GitHub’s app installation deletion endpoint with an App JWT.
5. Once revocation succeeds, ByteBin deletes the corresponding local installation record. A GitHub 404 counts as already revoked, so the local stale record is still removed.
6. Foreign-key cascades remove linked repository cache rows and dependent workspace records.
7. The client clears repository state and shows a success message/toast. If GitHub returns a different error, the client displays an error and does not report a successful disconnect.

Disconnecting revokes ByteBin’s app access; it does **not** delete source code, repositories, branches, or commits from GitHub. Reconnecting later creates a new installation flow.

## Live preview with Vercel Sandbox

The preview is an **MVP for a common MERN shape**: a Vite frontend on port `5173` and an optional Express backend on port `5000`. It does not run third-party repository code on the ByteBin API server.

### Flow

1. The user opens a connected repository and selects **Preview**.
2. `GET /api/git-workspace/:repoId/preview` loads any existing active session for that user/repo.
3. `POST` validates the GitHub App authorization and clone URL, then inserts a `git_preview_sessions` row with `status = creating`. Vercel Sandbox work is scheduled with Next.js `after()` so the HTTP response does not wait for `npm install`.
4. The runner fetches a short-lived GitHub App installation token server-side and calls `Sandbox.create` with `source.type = "git"`, `depth = 1`, and the selected branch. The token goes only to the sandbox SDK; it is never returned to the browser or written to Postgres.
5. A small Node inspection script reads candidate `package.json` and `.env` files. The server detects the frontend/backend folders, installs dependencies **without project secrets in the install environment**, then starts the dev servers detached with only allowlisted project env values.
6. `sandbox.domain(5173)` and `sandbox.domain(5000)` become the preview URLs. The panel polls `GET` every 2.5 seconds while the session is active and renders the frontend URL in a restricted iframe.
7. **Stop & delete** calls `Sandbox.delete()` and marks the row `stopped`, releasing the Vercel concurrency slot. Sandboxes also auto-terminate at their timeout.

Supported layouts are the repository root, `client/`, `frontend/`, `web/`, `ui/`, `server/`, `backend/`, and `api/`, including a repo directory nested at the clone root. The frontend command prefers `npm run dev`, falls back to `start`, then `vite`; the backend prefers `dev`, then `start`. Vite is started with `--host 0.0.0.0`, `--port 5173`, and `--strictPort`. `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.vercel.run` is injected into the runtime command; Vite has no supported `--allowedHosts` CLI flag. This prevents Vite 6.0.9+ from blocking the sandbox preview domain without allowing arbitrary hosts. The runner requires a successful HTTP response before marking a session as running, so a persistent proxy 502 is reported as a failed preview.

### Credentials

On Vercel, OIDC is preferred and needs no manual token. Locally:

```bash
cd client
npx vercel link
npx vercel env pull
npm run dev
```

`vercel env pull` writes `VERCEL_OIDC_TOKEN` into `client/.env.local`, which Next.js loads automatically. For non-Vercel hosts, set `VERCEL_TOKEN`, `VERCEL_TEAM_ID` (or `VERCEL_ORG_ID`), and `VERCEL_PROJECT_ID` as server-only variables. See `client/.env.example`.

### Quotas and limits

| Setting | Default | Purpose |
|---|---|---|
| `VERCEL_SANDBOX_VCPUS` | `1` | Sandbox CPUs; memory is 2 GB per vCPU. Clamped to 1–4 (8 GB max). |
| `VERCEL_SANDBOX_TIMEOUT_MS` | `1800000` | Sandbox lifetime (30 minutes); clamped to 5–45 minutes. |
| `VERCEL_SANDBOX_MAX_PER_USER` | `2` | Live previews per ByteBin user. |
| `VERCEL_SANDBOX_MAX_ACTIVE` | `10` | Global live previews, matching the Hobby concurrent-sandbox ceiling. |
| `VERCEL_SANDBOX_CREATIONS_PER_MONTH` | `100` | Per-user creations per calendar month, below the Hobby 5,000/month allowance. |

Counts and the insert share a Postgres advisory transaction lock, so concurrent requests cannot both cross a quota boundary. The app never enables auto-charge; when an allowance is exhausted, creation fails with HTTP 429 and a user-facing message.

### Security boundaries

- The browser supplies only a repository ID and branch; the URL and GitHub token come from the server's installation-scoped repository record.
- Clone URLs are restricted to `https://github.com/<owner>/<repo>`; branch refs are restricted to a conservative character set. Clone credentials are removed from git remotes/headers immediately after creation.
- The main API server never clones, installs, or executes repository code. Only the sandbox does.
- ByteBin's `process.env` is never copied into a sandbox. From a project `.env`, only an allowlist (`MONGODB_URI`, `MONGO_*`, `DATABASE_URL`, `ATLAS_URI`, `CORS_ORIGIN`, `CLIENT_URL`, `API_URL`, `VITE_API_URL`, `VITE_BACKEND_URL`, `NODE_ENV`) is injected into the start commands. `PATH`, `NODE_OPTIONS`, and similar keys are ignored.
- Project `.env` files are deleted from the sandbox after parsing. Install scripts therefore cannot read those credentials from disk, and the values are injected only into the later runtime commands.
- Command logs are capped at 40,000 characters, redacted using the parsed secret values, and stored as text — not executed as shell.
- The iframe uses `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` and `referrerPolicy="no-referrer"`; top-level navigation and arbitrary downloads are not granted.
- Stopping a preview deletes the sandbox and its orphan snapshots instead of leaving it billed against the account.

### MVP limitations

- Only one live preview per (user, repo) is exposed in this UI; the table keeps earlier sessions as history.
- Auto-detection covers the common Vite/Express layouts above; monorepos, pnpm/yarn workspaces, custom ports, and non-Node stacks are not supported yet.
- MongoDB works only when the project supplies its own allowlisted connection string; ByteBin does not provision a database.
- Logs are best-effort buffers, not a persistent terminal. A restarted session gets a fresh sandbox and a fresh row.
- The iframe will show a browser error if the project itself serves X-Frame-Options/CSP frame restrictions; use **Open in new tab** in that case.

## GitHub App configuration

### Required local environment variables

The example variables are documented in `client/.env.example`:

| Variable | Meaning |
|---|---|
| `GITHUB_APP_NAME` | GitHub App slug used in the installation URL, not the display name with spaces. |
| `GITHUB_APP_ID` | Numeric App ID used as the issuer (`iss`) when signing App JWTs. |
| `GITHUB_APP_PRIVATE_KEY` | Downloaded GitHub App PEM key used for RS256 signing. Keep it in the server environment only. Escaped newline values are normalized by the server. |

The values must all belong to the same GitHub App. Do not put the PEM into source control, a client-side variable, or a `NEXT_PUBLIC_` variable. `JWT_SECRET` is also required by the existing ByteBin server configuration because it signs and verifies installation state.

### GitHub App settings

- Set the App **Setup URL** to `https://<ByteBin-host>/api/github/install`; for local development this uses the local Next.js origin and `/api/github/install`.
- The App slug in GitHub must match `GITHUB_APP_NAME`.
- Repository **Metadata** read permission is needed to identify/list repository metadata.
- **Contents read** is needed to browse the tree and read files.
- Contents **write** permission is required for publishing commits; the active push route uses it through the installation token.
- GitHub installation repository selection determines the app’s repository access. The user can select repositories on GitHub and can change that selection in GitHub settings.
- This implementation does not require configuring an OAuth redirect URL for user OAuth. The active setup callback is the GitHub App Setup URL, not the OAuth callback route.

## Current limitations and legacy routes

### Not implemented yet

1. **Pull requests:** commits can be pushed to the selected branch, but PR creation is not implemented.
2. **Persistent local workspace:** file browsing reads GitHub API data directly; the only clone is the short-lived one inside a preview sandbox.
3. **Preview coverage:** only Vite on 5173 and Express on 5000 are detected automatically; custom ports, monorepos, pnpm/yarn workspaces, and non-Node apps are future work.
4. **Advanced file browser:** file paths are flat, not represented by expandable folders. Search works across the whole path. Binary files are not previewed, and large files above the current 1 MB limit are rejected.
5. **Cache reconciliation detail:** repository metadata is upserted when listed. A repo removed from GitHub installation scope may remain in the database cache until other cleanup occurs; GitHub will still enforce access on subsequent tree/file calls. Installation deletion clears the cache through cascading foreign keys.

### Placeholder and old endpoints

| File | Why it is not the active implementation |
|---|---|
| `client/src/app/api/git-workspace/route.ts` | Legacy workspace creation route returns HTTP 410 and directs callers to the GitHub repository browser. |
| `client/src/app/api/git-workspace/[workspaceId]/file/route.ts` | Returns example/mock files; current `GitWorkspace` calls `/api/github/repos/:repoId/file` instead. |
| `client/src/app/api/github/callback/route.ts` | Redirect-only legacy callback; it does not save installations. Use `/api/github/install` as Setup URL. |
| `client/src/app/api/git-workspace/[workspaceId]/ai/edit/route.ts` | Older authenticated edit endpoint returning HTTP 501; the workspace uses `/ai/chat` instead. |

## Validation performed

- `npm run typecheck --prefix client` passed after implementation changes.
- `npm test --prefix client -- --run src/server/preview/projectConfig.test.ts` passed (7 tests for URL/ref validation, env allowlisting, redaction, layout detection, and inspection parsing).
- `git diff --check` passed.
- In the browser, CodeEra displayed 75 file entries; searching `frontend/` exposed frontend paths.
- Wheel scrolling and dragging the visible scrollbar moved the file list independently.
- Wheel scrolling and dragging the code scrollbar moved file contents independently while the dashboard/workspace frame stayed fixed.

## Proposed design: direct push to GitHub from ByteBin

This section sketches a concrete design to extend the current read-only browser into a system that can edit files, commit, and push directly to GitHub (with optional PR creation).

### High-level objectives

- Create an isolated workspace per (user, repo) on the server (filesystem or temp dir) cloned via installation token
- Allow AI-assisted or manual edits with change tracking
- Stage/commit/push to a new branch or existing branch
- Create/update PR via GitHub API
- Record all actions in `git_workspaces`, `git_ai_sessions`, `git_push_history`
- Preserve existing security model (App JWT, installation tokens, HMAC-signed state)

### Target architecture

```mermaid
flowchart TD
  subgraph UI[Browser UI]
    GCP[GitControlPanel]
    GWS[GitWorkspace]
    GWI[GitWorkspaceIdea]
  end

  subgraph API[Next.js API Routes]
    GA[GET /api/github/auth]
    GI[GET /api/github/install]
    GR[GET /api/github/repos]
    GRT[GET /api/github/repos/:repoId/tree]
    GRF[GET /api/github/repos/:repoId/file]
    GD[DELETE /api/github/disconnect]
    GWSC[POST /api/git-workspace]
    GWSF[GET/PUT/POST /api/git-workspace/:id/file]
    GWAI[POST /api/git-workspace/:id/ai/edit]
    GWP[POST /api/git-workspace/:id/push]
  end

  subgraph SVC[Server Services]
    GAPP[server/github/app.ts]
    GIT[server/git/workspace.ts - clone/pull/commit/push]
    AI[server/ai/edit.ts - apply patches]
    DB[(Postgres)]
    FS[(Workspace FS /tmp/bytebin-workspaces)]
  end

  subgraph GH[GitHub]
    GAPPAPI[GitHub App API]
    GITAPI[Git endpoints / REST]
  end

  UI --> API
  API --> SVC
  SVC --> DB
  SVC --> FS
  SVC --> GH
  GAPP --> GAPPAPI
  GIT --> GITAPI
```

### Sequence: connect + create workspace + edit + push

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as GitWorkspace
  participant API as API Routes
  participant WS as server/git/workspace.ts
  participant FS as Filesystem
  participant DB as Postgres
  participant GH as GitHub

  User->>UI: Open repo
  UI->>API: POST /api/git-workspace {repoId, branch}
  API->>DB: getAuthorizedRepo + ensure installation
  API->>WS: createWorkspace(userId, repo)
  WS->>GH: git clone via https://x-access-token:{instToken}@github.com/owner/repo.git
  WS->>FS: /tmp/bytebin-workspaces/{workspaceId}
  WS->>DB: INSERT git_workspaces (workspace_path, branch, base_commit, status='active')
  API-->>UI: workspaceId, files

  User->>UI: Edit file or ask AI
  UI->>API: PUT /api/git-workspace/:id/file {path, content} or POST /api/git-workspace/:id/ai/edit
  API->>WS: apply change to FS (write file)
  API->>DB: log in git_ai_sessions if AI edit

  User->>UI: Push Changes
  UI->>API: POST /api/git-workspace/:id/push {branch, message, createPR:true}
  API->>WS: stage/commit/push
  WS->>FS: git add ., git commit -m message, git push origin branch
  WS->>GH: push using installation token (or credential helper)
  WS->>DB: INSERT git_push_history (status='success', commit_sha, pr_url)
  API->>GH: create PR if requested (POST /repos/:owner/:repo/pulls)
  API-->>UI: success + PR URL
```

### Key components to add

| Component | Purpose | Notes |
|---|---|---|
| `server/git/workspace.ts` | Clone, pull, checkout, apply patches, commit, push | Use `simple-git` or `child_process` with `git`. Use installation token in remote URL. Clean up old workspaces. |
| `server/git/crypto.ts` | Token handling for git | Never log tokens. Use short-lived installation tokens. |
| `app/api/git-workspace/route.ts` | Create workspace | Currently returns 410; replace with workspace creation. |
| `app/api/git-workspace/[workspaceId]/file/route.ts` | Read/write files in workspace | Add PUT/POST for writes. |
| `app/api/git-workspace/[workspaceId]/ai/edit/route.ts` | Apply AI edits as patches | Use LLM to generate unified diff/patches; apply with `git apply` or write files. Store in `git_ai_sessions`. |
| `app/api/git-workspace/[workspaceId]/push/route.ts` | Commit and push | Stage all changes, commit with message, push to branch, optionally open PR. Update `git_push_history`. |
| UI updates | Workspace management | Show branch selector, diff view, commit message input, "Create PR" toggle, push status. |

### Security considerations

- Clone only for repos user has access to via installations (enforce `getAuthorizedRepo`)
- Use installation access tokens (short-lived) for git auth
- Sign all state as now; consider adding workspace ownership checks on every request
- Restrict filesystem paths to workspace root (prevent path traversal)
- Don't persist tokens in DB/files; fetch on demand
- Rate limit push operations
- Audit log in `git_push_history`

### Implementation notes

- Store `workspace_path` as absolute path under controlled temp dir
- Track `base_commit` at clone time for diff display
- For AI edits, prefer applying structured changes and showing diff before commit
- Handle auth failures (token expiry) by refreshing installation token
- Clean up archived workspaces periodically
