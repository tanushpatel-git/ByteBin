# Library — repos, code ids, sub repos

A cross-check reference for the Library work (dashboard + Postgres/Mongo linkage + byte push).  
Each section lists what changed and where, so behaviour can be verified against the code.

Stack in play: client (Next.js), api-gateway (Express proxy), file-service (Express + Mongo),  
llms-service (code push + commit/PR messages), byte (CLI). Postgres owns account/repo identity;  
Mongo owns repo content. Done By Tanush's Patel.

---

## 1. Data model

**Postgres** `projects` (`client/src/server/db/schema.ts`)

| Column | Purpose |
| --- | --- |
| `id` | Postgres-owned repo identity (UUID). Sent to Mongo as `projectId`. |
| `user_id` | Owner — the Postgres user id, which Mongo stores as `ownerId`. |
| `name` | Main repo name (e.g. `day1`). One row per main repo. |
| `repo_url` | Mongo-side location. |
| `title_code` | **New.** The shareable code id (e.g. `Bytebin/day1/project1`). Added via `ALTER TABLE projects ADD COLUMN IF NOT EXISTS title_code`, so it applies to existing databases on boot. |
| `sub_repo` | **New.** `text[]` of the sub repo names the main repo currently contains — `NULL` when none (or when every sub was removed), `{Sliding Window, Sub Array}` when there are. Added via `ALTER TABLE projects ADD COLUMN IF NOT EXISTS sub_repo text[]`. Kept in step by the create/delete routes and **self-healed from Mongo on list** (see §3). Sub code ids are still *derived* (`Bytebin/<main>/<sub>`), never stored. |

**Postgres** `repo_access` (`client/src/server/db/schema.ts`)

| Column | Purpose |
| --- | --- |
| `project_id` | The repo being shared. Part of the composite primary key. |
| `viewer_id` | The connected user whose view is being controlled. Part of the composite primary key. |
| `allowed` | `true` (visible) or `false` (hidden). Defaults to `true`. A repo with **no row** is visible, so only `allowed = false` hides it. |
| `updated_at` | When the override last changed. |

Primary key `(project_id, viewer_id)` makes toggling a single upsert; `repo_access_viewer_id_idx` supports lookups by viewer. Deleting the repo or either account cascades the override away. The owner always sees their own repos; `repo_access` only filters what a connected viewer sees.

**Mongo** `RepoDesign` (`file-service/src/features/repo_management/repoDesign.model.js`)

- `ownerId` — Postgres user id (string).
- `projectId` — Postgres `projects.id` (string). The link back to the account.
- `name`, `titleCode`, `main_url`, `main_description`
- `files` — main repo code (`Mixed` map of path → contents).
- `collections_files[]` — sub repos, each with `name`, `sub_url`, `description`, `files`, `commitMessage`, `prDescription`.
- Unique index on `{ ownerId: 1, main_url: 1 }` → **a main repo name is unique per account**.

Sub name uniqueness within a repo is enforced in `repoCreate.controller.js` via a
`collections_files.sub_url: { $ne: sub }` guard plus duplicate-key (11000) → 409.

**Code id format:** `Bytebin/<main>[/<sub>]`, e.g. `Bytebin/day1` or `Bytebin/day1/project1`.

---

## 2. Create flow (Postgres → Mongo, linked)

`client/src/app/api/repo/createRepo/route.ts`

1. Resolves the signed-in user from the access token — the browser never sends a `userId`.
2. Mints a Postgres project (unless it is a sub repo; see below).
3. Calls the file service with `{ userId, projectId, mainFileName, main_description, subFileName, sub_description }`.
4. Stores the returned code id on the project row, and returns `titleCode` + `projectId`.
5. On failure, rolls the project row back so Postgres never keeps a repo with no Mongo document.

`file-service/.../repoCreate/repoCreate.controller.js` builds `titleCode` and now **returns it explicitly**
(kept `url` too, same value, for older callers).

### Sub repos attach to the existing project

A sub repo no longer mints a second Postgres row for the same main name:

- `findProjectByUserAndName()` in `client/src/server/db/project.repository.ts` looks up the main repo's row.
- If `subFileName` is provided and that row exists, the route **reuses** it and skips `createProject`.
- The row always stores the **main** code id (`Bytebin/day1`). A combined create — main *and* sub in one
request — and a sub that minted the row both get the main's id synthesized, never the sub's
(`Bytebin/day1/project1`). Without this, the row was stored blank (or, earlier, with the sub's id), so
the main and its sub both rendered `Bytebin/day1/project1/project1`.
- On every sub create, `appendProjectSubRepo()` adds the sub name to the row's `sub_repo` array
(idempotently), so Postgres reflects what the repo now contains.
- Rollback on failure only deletes a row this request actually created.

---

## 3. Library list — merge, speed, orphan cleanup

`client/src/app/api/repo/list/route.ts` (`GET /api/repo/list`)

**What it returns:** each Postgres project enriched from Mongo — `id`, `name`, `codeId`, `repoUrl`,
`files`, `commitMessage`, `prDescription`, `subFiles[]` (each with its own `codeId` and `files`),
`createdAt`, `updatedAt`.

**Speed:** Postgres and Mongo are now read **in parallel** (`Promise.all`). Previously the route
waited for Postgres to finish before calling Mongo, so every page load paid the Mongo round trip
on top of the Postgres round trip.

**Full pagination:** `fetchAllMongoRepos()` walks *every* page of `/api/repo/getAllRepos/:userId`
(the endpoint caps 100 per page) and builds a map keyed by `main_url`. A partial read would make a
healthy repo look missing. A safety cap (`MONGO_MAX_PAGES = 20`) stops an unbounded loop and marks
the view incomplete.

**Orphan cleanup (what was asked for):** if Mongo answered **completely** (`ok && complete`) and a
Postgres project has no matching Mongo repo, that row is an orphan — it would otherwise sit in the
Library showing a code id for a repo that no longer exists. Those rows are **deleted** here, so the two
stores agree again. The returned list only includes live repos.

**Sub-list self-heal (new):** Mongo owns repo content, so when the trusted view is available each
surviving row's `sub_repo` is rewritten from the document's `collections_files`
(`syncProjectSubRepos()`). A sub removed out-of-band — or by any path that bypasses our routes — still
disappears from Postgres on the next list, keeping the row a faithful index of the repo.

Safety: cleanup only runs when the Mongo view is trustworthy. A Mongo outage, a non-2xx response, or a
partial page walk returns `ok: false` / `complete: false` — in that case the route keeps the Postgres
rows (code ids only, no code) and **deletes nothing**, so a Mongo blip can never wipe the Library. The
same guard covers the `sub_repo` sync.

**Viewer visibility:** `listLibraryProjectsForUser()` returns the caller's own repos plus repos owned by accounts that accepted the caller's connection request. That same query excludes any shared repo with a `repo_access` row for `(project_id, viewer_id)` where `allowed = false` — so a repo the owner hid in Seeking Management never reaches the Library. See [`seeking-control-workflow.md`](./seeking-control-workflow.md) for the owner-side toggle.

---

## 4. Delete

**New route** `client/src/app/api/repo/deleteRepo/route.ts` (`POST /api/repo/deleteRepo`)
→ gateway `api-gateway/src/features/repo/repo.controller.js` → file service.

- `mainFileName` only → deletes the whole Mongo document (subs included) **and** the Postgres row(s)
for that user/name (`deleteProjectsByUserAndName`).
- `mainFileName` + `subFileName` → removes just that sub from `collections_files`, and drops the name
from the main repo's `sub_repo` array (`removeProjectSubRepo`, which collapses an emptied array back
to `NULL`). The main repo's Postgres row — and its code id — is left intact.

**Backend semantics fix** `file-service/.../repoDelete.controller.js`:
deleting a sub previously also deleted the *entire* document when it held only one sub — destroying the
main repo and its code along with the last sub. A sub delete now **only** `$pull`s that one sub and
never drops the document; the document lives until the **main** repo itself is deleted. This is what
keeps the main repo (and its code id) alive after its last sub is removed, even when the main repo has
no pushed code of its own.

---

## 5. Dashboard UI

`client/src/features/dashboard/components/LibraryPanel.tsx`

- **Code id + copy button** on every repo row (`Bytebin/day1`). When a repo or sub has code, an **eye**
button replaces the copy button on that row and opens the code viewer (§5.1); the copy button stays
for entries with no code yet.
- **Expand** a repo → main code (one copyable block per file) and a **SUB REPOS** section. A repo or
sub with no code shows only its code id plus a `byte push <code-id>` hint. No starter templates.
- **Add sub repo** — inline form inside an expanded repo (name + optional description).
- **Delete** — trash icon on each repo row (main) and on each sub card, each behind a confirm dialog.
- **Refresh** — icon button in the toolbar re-fetches the list.
- **Create dialog** — result screen shows the code id with a copy button and the project id.

Hooks: `useLibrary.ts` (query + cache mutators `addRepo`, `addSubToRepo`, `removeRepo`,
`removeSubFromRepo`, plus `refresh`/`refreshing`), `useCreateRepo.ts`, **new** `useDeleteRepo.ts`.
API surface: `client/src/features/dashboard/api/repo.ts` (`getLibrary`, `createRepo`, `deleteRepo`).

---

Hooks: `useLibrary.ts` (query + cache mutators `addRepo`, `addSubToRepo`, `removeRepo`,
`removeSubFromRepo`, plus `refresh`/`refreshing`), `useCreateRepo.ts`, **new** `useDeleteRepo.ts`.
API surface: `client/src/features/dashboard/api/repo.ts` (`getLibrary`, `createRepo`, `deleteRepo`).

### 5.1 Code viewer

Clicking the **eye** on a repo or sub (only shown when that entry `hasCode`) opens the **full-screen**
code viewer at `/code/<projectId>` — `client/src/app/code/[projectId]/page.tsx`, which renders
`RepoCodeView.tsx`. It is its own route **outside the dashboard shell** (no sidebar/header), so the
whole window is the editor: a pinned **file tree** on the left (the main repo's files, then each sub
repo's files) and the **selected file's contents** on the right. The tree never moves; only the code
pane scrolls when a file is longer than the viewport. A sub's eye opens the same page with
`?sub=<name>`, so that sub's first file is preselected. A **Back to library** button returns to
`/dashboard/library`. (The viewer's inner scroll regions carry `data-lenis-prevent` so the app's
global Lenis smooth-scroll does not hijack them.)

The code is **editable in the browser** and can be pushed back from the web app:

- Each file is a textarea (line-number gutter, 2-space Tab, monospace). Edits are keyed by
`<group>⠂<path>` and held in memory; a file with unsaved edits shows a dot in the tree and an
**Unsaved changes** pill, and the top bar shows **Push code (n)** where `n` is the changed-file count.
- **Push code** sends each changed file *group* — the main repo's files, or one sub repo's files — to
`POST /api/repo/[projectId]/push` with `{ subFileName?, files }` (whole-group file maps, matching the
CLI's per-repo/per-sub push). On success the group's edits clear and the code query is invalidated.
- **Commit & PR** button in the code bar opens a right-hand panel showing, for the file's group (main
or sub), the **AI-generated commit message** and **PR description** from that group's last push. These
come from the repo document's `commitMessage`/`prDescription` (main) and each sub's own fields, so
after a push the invalidated query reloads them and the panel shows the new text. If a group has never
been pushed, the panel says so.
- That route checks the caller owns the repo (`findProjectByIdForUser`), then relays to the gateway
`/api/push/execute` **with the caller's own bearer token**, so llms-service verifies identity itself.
The push regenerates the commit message + PR description (LLM) and writes `files` into Mongo.

The code comes straight from Mongo, never through the client:

- `RepoCodeView` → `useRepoCode` → `getRepoCode(projectId)` posts to `/api/repo/[projectId]`.
- That route resolves the caller from the access token, looks the row up with `findProjectByIdForViewer(userId, projectId)`, and only then asks the file service for the document. That one query authorizes the caller as the owner **or** as an account with an accepted connection to the owner, and rejects a repo the owner hid from that viewer via `repo_access` (`allowed = false`). Anything else is a `404`, so code ids cannot be used to read a repo the caller may not see.
- Push remains owner-only: `POST /api/repo/[projectId]/push` still uses the owner-scoped `findProjectByIdForUser`, so an accepted connection can read shared code but never write it.
- Gateway: `GET /api/repo/getRepoByProjectId/:projectId` → file-service `repoGet.getRepoByProjectId`
(`RepoDesign.findOne({ projectId })`), which returns the whole document (`files` + every sub's
`files`, plus `commitMessage`/`prDescription` on the document and on each sub). Hooks/API:
`useRepoCode.ts`, `usePushRepoCode.ts`, `getRepoCode` + `pushRepoCode` +
`RepoCode`/`RepoCodeSubFile`/`PushRepoCodeInput` in `api/repo.ts`.
- `/code` is a protected page (added to `protectedRoutes` in `src/proxy.ts`), and the component also
redirects to `/login?redirect=/code/<id>` once auth is known and there is no user.

---

## 6. CLI — `byte push` asks for the code id

`byte/bin/cli.js`

- New `parseCodeId()` accepts `Bytebin/<main>[/<sub>]` **or** a bare `<main>[/<sub>]`.
- `byte push` now prompts **"Enter the code ID (quote it if it has spaces…)"** when none is given.
Accepts a positional code id or `--code-id`.
- Help text and examples updated.
- `byte update` now reuses `parseCodeId()` (it previously re-implemented parsing and only worked
with a `Bytebin/`-prefixed id).

### CLI login (`byte login` / `logout` / `whoami`)

The CLI authenticates against the Next.js server (default `http://localhost:3000`, override with
`--auth-url`, `BYTE_AUTH_URL`, or `authUrl` in `.byterc.json`). Push/update still go through the API
gateway (default `http://localhost:8008`).

The CLI does **not** share the browser's session machinery. The web flow's refresh cookie is rotated
on every use, reuse-detection revokes the account on a stale replay, and a dashboard sign-in
supersedes every other session — three separate ways `byte push` kept getting logged out. Instead:

- `byte login` — prompts for email + password (or `--email`/`--password`), `POST`s to
`/api/auth/cli/login` (rate-limited with the same buckets as the web login), and stores the
result in `~/.bytebin/credentials.json` with mode `0600` (directory `0700`). The file holds the
15-minute access token, the long-lived `cliToken`, both expiries, the auth URL, and the user
record — no cookie, ever. The route sets no cookie and supersedes nothing, so a CLI login and a
web login coexist. Logging in again from the same machine best-effort-revokes the token it
replaces. Credentials are deliberately kept out of `.byterc.json` so a shared or committed config
file can never leak a token.
- **The** `cliToken` is an opaque 384-bit token, stored server-side as a SHA-256 hash in the
`cli_tokens` table, created with a 7-day expiry. It is **never rotated**: every successful
refresh slides `expires_at` a fresh seven days forward (one atomic `UPDATE` that validates and
slides together). An actively used CLI therefore never expires; an untouched one lapses on its own
after a week. Web "log out everywhere" (`scope: "all"`) revokes CLI tokens too.
- `byte logout` — best-effort `POST /api/auth/cli/logout` with the stored token (the old cookie
route is used for pre-`cliToken` credentials files), then deletes the credentials file.
- `byte whoami` — prints the signed-in user, plus a note when the CLI session or access token
has expired.
- `byte push` **/** `byte update` — resolve identity as the login session → error prompting
`byte login`. With a session, the CLI sends `Authorization: Bearer <token>` and no longer prompts
for a user id. Before each request it exchanges the `cliToken` at `/api/auth/cli/refresh` for
a fresh access token when the old one is expired or within 60 s of expiring (the exchange slides
the CLI token's expiry at the same time), and tells you to log in again if the refresh fails.
Older credentials files with a `refreshToken` still fall back to the old cookie route until the
next `byte login`. A legacy `--id <userId>` path exists but is gated behind `BYTE_ALLOW_LEGACY_ID=1`.

### How push authenticates end-to-end

1. When the stored access token is stale, the CLI exchanges its long-lived `cliToken` at

   `POST /api/auth/cli/refresh` for a new one (that call also slides the `cli_tokens` expiry). The
     `cliToken` itself never travels to the gateway — only the short-lived JWT does.
2. The CLI holds a JWT access token (15 min, `type: "access"`, signed with `JWT_SECRET`).
3. The **API gateway** relays the caller's `Authorization` header to llms-service

   (`api-gateway/.../code-push.controller.js` and `code-update.controller.js`, via the existing
     `lib/authorization.js` helper).
4. **llms-service** verifies the token in a new `src/lib/auth.middleware.js` (mirrors

   `llms-service/src/lib/auth.middleware.js`), sets `req.user = { userId, role }`, and the controllers use
     `req.user.userId` as `ownerId`. A body `userId`/`id` remains only as a legacy fallback.
5. The `RepoDesign` model in llms-service was **aligned to** `ownerId: String` to match file-service

   (both read/write the same `repodesigns` collection). It previously declared `ownerId: ObjectId`,
     which threw a `CastError` on a Postgres UUID. The `mongoose.Types.ObjectId.isValid()` check was
     removed from the push/update middlewares — a UUID is not, and should not be, a Mongo ObjectId.

This makes push work for every logged-in user, not just Mongo-ObjectId ones.

> **Setup gotcha (caused real 401s).** llms-service reads `JWT_SECRET` **at require time** —
> `auth.middleware.js` captures it into a top-level `const`. So two things must hold:
>
> 1. `llms-service/.env` must define `JWT_SECRET` with the **same value** as `client/.env`
>
>    (copy it; `.env.example` only has a placeholder).
> 2. `server.js` must call `dotenv.config()` **before** `require("./src/app")`. A late `config()`
>
>    leaves `JWT_SECRET` undefined, `jwt.verify` throws, and every push returns
>      `401 Invalid or expired token` even for a perfectly valid login. (Fixed by loading the
>      environment before the app.)
>
> Also note access tokens live only **15 minutes** — a stale token yields the same 401. The CLI
> refreshes automatically on the next push, so re-run the push rather than re-login.

### Code ids with spaces

A code id can contain a space (`Bytebin/my project`). Left unquoted, a shell would split it into two
arguments and `byte push` would fail. Handled in three places:

- **CLI prompt/help** — the prompt and example show the quoted form (`"Bytebin/project-alpha/src"`).
- `parseCodeId()` — strips a surviving pair of surrounding `"`/`'` so a quoted literal still
parses. (The shell normally strips quotes from argv, so both the quoted and bare forms work.)
- **Dashboard UI** — `shellCodeId()` in `LibraryPanel.tsx` quotes the code id for anything
terminal-facing: the `byte push …` hints and the **copy** button now emit the shell-safe quoted
form. Displayed code ids match exactly what gets copied. A code id with no spaces is shown and
copied unchanged.

Names travel only through JSON bodies and Mongo query fields (never URL path segments), so no
percent-encoding is needed server-side.

---

## 7. Files changed

Modified:

- `byte/bin/cli.js`
- `client/src/app/api/auth/logout/route.ts` (`scope: "all"` also revokes CLI tokens)
- `client/src/app/api/repo/createRepo/route.ts`
- `client/src/app/api/repo/list/route.ts`
- `client/src/features/dashboard/api/repo.ts`
- `client/src/features/dashboard/components/LibraryPanel.tsx`
- `client/src/features/dashboard/hooks/useLibrary.ts`
- `client/src/server/db/project.repository.ts`
- `client/src/server/db/schema.ts` (now also creates `cli_tokens`)
- `client/src/lib/session.ts` (`CLI_TOKEN_MAX_AGE`)
- `file-service/src/features/repo_management/repoCreate/repoCreate.controller.js`
- `file-service/src/features/repo_management/repoDelete/repoDelete.controller.js`
- `file-service/src/features/repo_management/repoDelete/repoDelete.route.js`
- `api-gateway/src/features/code-push/code-push.controller.js` (forward Authorization)
- `api-gateway/src/features/code-update/code-update.controller.js` (forward Authorization)
- `llms-service/src/features/code-push/code-push.route.js` (auth middleware)
- `llms-service/src/features/code-push/code-push.middleware.js` (drop ObjectId check)
- `llms-service/src/features/code-push/code-push.controller.js` (use req.user.userId)
- `llms-service/src/features/code-update/code-update.route.js` (auth middleware)
- `llms-service/src/features/code-update/code-update.middleware.js` (drop ObjectId check)
- `llms-service/src/features/code-update/code-update.controller.js` (use req.user.userId)
- `llms-service/src/model/repoDesign.model.js` (ownerId → String)
- `llms-service/package.json` (+ jsonwebtoken)

New:

- `client/src/app/api/auth/cli/login/route.ts`
- `client/src/app/api/auth/cli/refresh/route.ts`
- `client/src/app/api/auth/cli/logout/route.ts`
- `client/src/app/api/repo/deleteRepo/route.ts`
- `client/src/features/dashboard/hooks/useDeleteRepo.ts`
- `client/src/server/auth/cli-tokens.ts`
- `llms-service/src/lib/auth.middleware.js`

**Sub-repo sync (§1/§3/§4) touched** `client/src/server/db/schema.ts` (+`sub_repo` column + `ALTER`),
`client/src/server/db/project.repository.ts` (`appendProjectSubRepo`, `removeProjectSubRepo`,
`syncProjectSubRepos`; `sub_repo` on `Project`/`ProjectSummary`/`PROJECT_COLUMNS`),
`client/src/app/api/repo/createRepo/route.ts`, `client/src/app/api/repo/deleteRepo/route.ts`,
`client/src/app/api/repo/list/route.ts`, and
`file-service/src/features/repo_management/repoDelete/repoDelete.controller.js`.

**Code viewer (§5.1) added/ touched** `client/src/app/code/[projectId]/page.tsx` (new),
`client/src/app/api/repo/[projectId]/route.ts` (new),
`client/src/app/api/repo/[projectId]/push/route.ts` (new),
`client/src/features/dashboard/components/RepoCodeView.tsx` (new, editable + Push code),
`client/src/features/dashboard/hooks/useRepoCode.ts` (new),
`client/src/features/dashboard/hooks/usePushRepoCode.ts` (new),
`client/src/server/db/project.repository.ts` (`findProjectByIdForUser`),
`client/src/features/dashboard/api/repo.ts` (`getRepoCode`, `pushRepoCode`, `RepoCode`,
`RepoCodeSubFile`, `PushRepoCodeInput`),
`client/src/features/dashboard/components/LibraryPanel.tsx` (eye `onClick` → `/code/<id>`),
`client/src/proxy.ts` (`/code` protected),
api-gateway `repo.routes.js`/`repo.controller.js` (`getRepoByProjectId`), and file-service
`repoGet.route.js`/`repoGet.controller.js`/`repoGet.middleware.js` (`getRepoByProjectId`). The web push
reuses the existing push pipeline (gateway `/api/push/execute` → llms `executePush`) with no changes.

**Seeking Management / repo visibility (§1/§3/§5.1) added/touched** `client/src/server/db/schema.ts`
(`repo_access` table + index), `client/src/server/db/repo-access.repository.ts` (new:
`getRepoAccessForViewer`, `setProjectAccess`), `client/src/server/db/connection.repository.ts`
(`listAcceptedViewers`), `client/src/server/db/project.repository.ts` (`listLibraryProjectsForUser`
and `findProjectByIdForViewer` apply visibility), `client/src/app/api/connections/viewers/route.ts`
(new), `client/src/app/api/repo/access/route.ts` (new), `client/src/app/api/repo/[projectId]/route.ts`
(viewer authorization), and the dashboard `SeekingManagementPanel.tsx` + `useSeekingManagement.ts` +
`api/connections.ts` + `api/repo.ts`.

---

## 8. Verification

Run in `client/`:

```bash
npm run typecheck   # tsc --noEmit — clean
npm run lint        # eslint — clean
npm run test        # vitest — 11 files / 80 tests passed
npm run build       # Next build — clean
```

Node syntax on the touched services:

```bash
node --check byte/bin/cli.js
node --check api-gateway/src/features/code-push/code-push.controller.js
node --check api-gateway/src/features/code-update/code-update.controller.js
node --check llms-service/src/lib/auth.middleware.js
node --check llms-service/src/features/code-push/code-push.middleware.js
node --check llms-service/src/features/code-push/code-push.controller.js
node --check llms-service/src/features/code-update/code-update.middleware.js
node --check llms-service/src/features/code-update/code-update.controller.js
node --check llms-service/src/model/repoDesign.model.js
node --check file-service/src/features/repo_management/repoCreate/repoCreate.controller.js
node --check file-service/src/features/repo_management/repoDelete/repoDelete.controller.js
node --check file-service/src/features/repo_management/repoGet/repoGet.controller.js
node --check file-service/src/features/repo_management/repoGet/repoGet.middleware.js
node --check file-service/src/features/repo_management/repoGet/repoGet.route.js
node --check api-gateway/src/features/repo/repo.controller.js
node --check api-gateway/src/features/repo/repo.routes.js
```

**Live e2e (code viewer).** `GET :8011/api/repo/getRepoByProjectId/<projectId>` and the gateway proxy
return `200` with the document; a non-UUID is `400`, an unknown UUID is `404`. Through the client route
`GET :3000/api/repo/<projectId>` with a real access token: own repo → `{ success: true, repo: {...} }`
(real `files` listed); no token → `401`; a repo the caller does not own → `404` (ownership is checked in
Postgres before Mongo is read).

**Live e2e (sub-repo sync, throwaway user).** With all services up: create main `Array` + subs
`Sliding Window`, `Sub Array` → Postgres row `sub_repo = {Sliding Window, Sub Array}` while `title_code`
stays `Bytebin/Array`. Delete `Sliding Window` → `sub_repo = {Sub Array}`, Mongo doc keeps the other sub.
Delete the **last** sub with no main code → **Mongo doc survives** (`collections_files: []`, `files: null`)
and `sub_repo` becomes `NULL`. Injecting drift (`sub_repo := {Ghost}`) then `GET /api/repo/list` rewrites
it back to Mongo's `{Kadane}`. Deleting the main → Postgres row gone **and** Mongo doc gone. Probe user
and rows then cleaned up.

---

## 9. Known caveats / open items

Pushing to a sub that does not exist yet returns 404. The push matches  
collections_files.sub_url without creating it. Fix would be to create the sub on first push.  
Not done yet.

Legacy --id fallback. Passing --id <userId> to push/update still works without a token but  
is off by default: it trusts a client-supplied userId, so it now requires  
BYTE_ALLOW_LEGACY_ID=1 in the environment. The token path always wins when logged in.

CLI sessions are not in the sessions UI. /api/auth/sessions lists refresh_tokens only, so  
a cli_token row does not appear as a device. It is still revoked by web "log out everywhere" and  
by byte logout; only the listing is missing. Not done yet.

Old credentials files fall back to the cookie flow. A credentials.json written before the  
cliToken flow has no cliToken, so ensureFreshToken uses the legacy  
bb_refresh rotation path until the next byte login replaces the file. That path can still be  
killed by a web sign-in (supersede) — re-login once to move to the new flow.

Orphan cleanup is a delete on a GET. It only runs when Mongo reports a complete view, but it is  
still a write side-effect on a read endpoint (self-healing, consistent with the schema replay style).

A main create always mints a fresh row. Creating a sub before its main therefore leaves two  
projects rows with the same (user_id, name) (pre-existing). The sub_repo helpers update by  
(user_id, name), so both rows track the same subs and the list shows the repo twice until the  
duplicate is removed. The normal flow creates the main first, so this only arises from the unusual  
sub-first path. Not done yet.

sub_repo sync is a write on a GET. Same self-healing-on-read trade-off as orphan cleanup  
(guarded by the same Mongo-trust check).

Live Mongo inspection done. Sub-repo sync was verified end-to-end against the running services  
(create → delete sub → delete last sub → drift self-heal → delete main); see §8.

---

## 10. How to cross-check

**Auth / push:**

1. `byte login` → enter email + password → `Logged in as <email>`. Confirm `~/.bytebin/credentials.json`

   exists and is mode `0600`, and that it now holds a `cliToken` (no `refreshToken`).
2. Confirm a row appeared in Postgres: `SELECT user_id, expires_at FROM cli_tokens;` — `expires_at`

   is ~7 days out.
3. `byte whoami` → shows the signed-in user.
4. `byte add .` then `byte push "Bytebin/Array"` → no `400 "Invalid user id"` and no Mongo

   `CastError`; the push reaches llms-service and updates the repo.
5. `byte push "Bytebin/Array/Sliding Window"` → pushes to the `Sliding Window` sub.
6. **Sliding expiry:** rewind the row (`UPDATE cli_tokens SET expires_at = now() + interval '30 seconds';`),

   wait for the stored access token to lapse (or set `expiresAt` in credentials.json to `0`), then
     `byte push` again → succeeds, and the row's `expires_at` is back to ~7 days out.
7. Expire/delete the credentials file → `byte push` → `Not logged in. Run 'byte login' first`.
8. `byte logout` → credentials file removed, `byte whoami` → `Not logged in`, and the row shows

   `revoked_at` set with reason `logout`. A subsequent `byte push` fails with
     `Your session has expired` if credentials are restored from a backup.

**Library / code ids:**

1. Create a main repo → the code id appears in the list and in the create dialog, with a copy button.
2. Expand it → **Add sub repo** → create `Sliding Window` → it appears under **SUB REPOS** with code

   id `Bytebin/Array/Sliding Window`. No duplicate `Array` row is created.
3. Delete a sub → only that sub disappears; the main repo and its code survive.
4. Delete the main repo → the repo and all its subs disappear from the Library, and its Postgres row

   is gone.
5. Orphan: delete a Mongo repo document behind the app's back → load / press **Refresh** → the stale

   row disappears from the Library (and is deleted from `projects`).

**Code viewer:**

1. A repo with code shows an **eye** on its row; a repo with no code shows the copy button instead.
2. Click the eye → full-screen `/code/<projectId>` (no dashboard sidebar): file tree pinned on the left

   (main + subs), the first file's code on the right; click any file to switch.
3. Edit a file → it gets a dot in the tree and an **Unsaved changes** pill; the top bar shows

   **Push code (n)**. Scroll a long file → only the code pane moves; the left tree stays put.
4. Click **Push code** → the changed group(s) push, the edits clear, and the toast shows success; the

   Mongo document's `files`/`commitMessage`/`updatedAt` change (verify with the file-service
     `getRepoByProjectId`). A push you don't own is `404`; no session → `401`; empty/invalid files → `400`.
5. Click **Commit & PR** in the code bar → a right panel shows the AI commit message and PR description

   for the current group (main or sub); after a push it reflects the newly generated text.
6. **Back to library** returns to `/dashboard/library`.
7. Click the eye on a sub card → same page with `?sub=<name>`, that sub's first file preselected.
8. Open a project id that is not yours → 404 (no code leaks); with no session → redirect to login

   (`/login?redirect=/code/<id>`).
