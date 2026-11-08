# Seeking Control: workflow and architecture

This guide describes the current **Seeking Control** feature in ByteBin: how users find one another by merchant code, send and handle connection requests, view repositories shared by accepted connections, and control which of their own repos each connected user may see.

The dashboard page is `/dashboard/seeking-control`. Its four tabs are **Find by code**, **Requests**, **Connected libraries**, and **Seeking Management**. The companion diagram is [`seeking-control-workflow.mmd`](./seeking-control-workflow.mmd) (Mermaid).

## What the feature does

Seeking Control connects ByteBin accounts through a user's merchant code. A connection request starts as `pending`; the recipient can accept or reject it. An accepted connection allows the requester to browse the recipient's ByteBin library repositories and read code that has been pushed there.

The repository owner keeps the final say over what a connected user sees. **Seeking Management** lets the owner toggle any repo off for a specific connected user; a hidden repo disappears from that user's Connected libraries list and its code-viewer route returns `404`.

It does not grant the requester permission to edit or push code to the other person's repository. Repository ownership, accepted-connection access, and per-repo visibility are all checked on the server.

## Main flow

```mermaid
flowchart TD
  A[Open Seeking Control] --> B{Choose a tab}
  B --> C[Find by code]
  C --> D[Look up merchant code]
  D --> E[Preview profile and current request status]
  E --> F[Send request]
  F --> G[Recipient gets notification]
  G --> H[Recipient accepts or rejects]
  H --> I{Accepted?}
  I -->|Yes| J[Requester sees owner's shared libraries]
  J --> K[Open repository code in read-only viewer]
  I -->|No| L[Status remains rejected; requester may send again]
  B --> M[Requests: inspect received/sent and status]
  B --> N[Seeking Management: pick a connected user]
  N --> O[Toggle a repo off for that user]
  O --> P[repo_access row allowed=false]
  P --> Q[Repo hidden from that viewer's library and code route]
```

## 1. Find a person by merchant code

1. The user enters a merchant code in `StudentSeekingPanel` and submits **Search**.
2. The browser calls `GET /api/connections/lookup?merchantCode=...` through the shared API client.
3. The route resolves the signed-in ByteBin user, trims the code, and resolves the code owner and the viewer's existing request to them in **one query** (`findMerchantProfileWithRequest`: `users LEFT JOIN connection_requests`).
4. It returns a limited profile (name, role, merchant code, avatar URL) plus any existing request status between the two accounts.
5. The route rejects an empty code, an unknown code, or the caller's own code.
6. The panel shows the profile and status. It enables sending when there is no request or the previous request was rejected.

The lookup does not create a connection. It only previews the account and current relationship state.

## 2. Send a connection request

1. **Send connection request** calls `POST /api/connections/requests` with the merchant code.
2. The route authenticates the caller again and calls `createConnectionRequestByMerchantCode(fromUserId, merchantCode)`.
3. That repository function resolves the target, rejects self/unknown codes, and inserts or reopens the request in **one statement** (`WITH target … INSERT … ON CONFLICT DO UPDATE … UNION ALL existing/self/not_found`).
4. The result is `{ outcome: "created" | "existing", request }` or `{ outcome: "self" | "not_found" }`. An existing pending or accepted request is returned as-is; a rejected request is reopened as `pending`.
5. A notification is created for the recipient only when `outcome === "created"` (new request or reopened rejected request). Retrying an already pending request does not send another notification.
6. The browser displays the returned status and invalidates the shared request-list cache so the Requests tab refreshes from the server.

The requester is stored as `from_user_id`; the merchant-code owner is `to_user_id`.

## 3. Review requests

The **Requests** tab uses `useConnectionRequests` to call `GET /api/connections/requests`. The route returns both directions from **one query** (`listConnectionRequests`: `UNION ALL` with an `incoming`/`outgoing` tag, split and sorted in JS):

- **Received:** requests addressed to the signed-in user, with the requester’s profile.
- **Sent:** requests created by the signed-in user, with the recipient’s profile.

The UI filters either list by `pending`, `accepted`, or `rejected`. The received list puts pending requests first. Only a received request that is still pending has Accept and Reject actions.

When the recipient chooses an action, the browser calls `PATCH /api/connections/requests/:id` with `accept` or `reject`. The route runs a single recipient-scoped, `status = 'pending'`-guarded `UPDATE`. If it affects no row, the route re-reads the request by id to distinguish `404` (not found), `403` (owned by someone else), and `409` (already handled). On success it notifies the requester, and the browser refetches the request lists.

## 4. Browse connected libraries

1. The **Connected libraries** tab loads the signed-in user’s sent requests and the library list.
2. Accepted outgoing requests identify the owners whose repositories the user may browse.
3. `GET /api/repo/list` resolves the signed-in user and calls `listLibraryProjectsForUser`, which returns their own projects plus projects owned by accepted connection owners in **one query**.
4. That query also applies per-repo visibility: a shared repo is excluded when a `repo_access` row exists for `(project_id, viewer_id)` with `allowed = false`. The owner’s own repos are never filtered.
5. PostgreSQL supplies project identity, owner, code IDs, and sub-repository names. MongoDB owns the actual pushed files.
6. The route calls the file service to check which main repositories and sub-repositories contain code. It pages through results with bounded concurrency and caches complete code-presence flags in Upstash Redis. Incomplete reads are not treated as a complete cached library result.
7. The panel groups shared repositories by accepted owner and disables **View code** for repositories with no code.
8. Selecting **View code** opens `/code/:projectId`. The route authorizes the caller through `findProjectByIdForViewer`, which checks ownership, accepted connection, and `repo_access` visibility in **one query**, then returns the main and sub-repository contents from the file service/MongoDB. A cached response may be used unless the viewer requests a fresh read.

Shared code is exposed through a read-only viewer. The server-side owner check remains in place for write routes, so an accepted connection is not write permission.

## 5. Manage per-repo visibility

The **Seeking Management** tab is the owner’s side of the connection. It lists every account whose connection request the owner accepted and lets the owner hide or restore individual repos for each of them.

1. `SeekingManagementPanel` calls `GET /api/connections/viewers`, which returns `listAcceptedViewers(ownerId)` — the accepted connections, ordered by name.
2. Selecting a connected user calls `GET /api/repo/access?viewerId=<uuid>`. The route calls `getRepoAccessForViewer(ownerId, viewerId)`, which in **one query** returns:
   - `connected` — whether that viewer has an accepted connection to the caller, and
   - `repos` — every repo the caller owns, each with `allowed = COALESCE(repo_access.allowed, true)`.
3. The panel shows a **Visible/Hidden** switch per repo and a “N of M visible” count.
4. Flipping a switch calls `PATCH /api/repo/access` with `{ viewerId, projectId, allowed }`. `setProjectAccess` performs the ownership check, the accepted-connection check, and the `repo_access` upsert in **one statement**, returning `{ connected, updated }`:
   - `connected: false` → `403` (“That user is not connected with you.”).
   - `updated: false` → `404` (“Repo not found.”) — the repo is not the caller’s or does not exist.
   - otherwise → `200` with `{ projectId, allowed }`.
5. The mutation patches the cached access list in place so the toggle responds immediately; the next open of that viewer refetches from the server.

### Visibility semantics

- A repo is **visible by default**. Only a row with `allowed = false` hides it, so an absent `repo_access` row means “visible”.
- Setting `allowed = true` restores visibility (the row is upserted, not deleted).
- Visibility is per `(repo, viewer)` pair. Hiding a repo from one connected user does not affect any other viewer.
- The owner always sees their own repos; `repo_access` only filters the shared view.
- Enforcement happens in both the library list and the code-viewer authorization, so hiding a repo also blocks direct `/code/:projectId` access, not just the UI.

## State and storage

| Store | Records used by Seeking Control |
|---|---|
| PostgreSQL `users` | Account identity, display profile, role, unique merchant code. |
| PostgreSQL `connection_requests` | Requester (`from_user_id`), recipient (`to_user_id`), status, timestamps. |
| PostgreSQL `repo_access` | Per-repo visibility override: `(project_id, viewer_id)`, `allowed`, `updated_at`. |
| PostgreSQL `notifications` | New request and accept/reject notifications. |
| PostgreSQL `projects` | Repository owner, name, code ID, URL, and sub-repository names. |
| MongoDB `RepoDesign` via file service | Actual main-repository and sub-repository file contents. |
| Upstash Redis | Cached library code-presence flags and repository-code responses. |
| TanStack Query cache | Request list and Seeking Management viewer/access lists; invalidated/patched after changes. |

## Access and status rules

- Every connection endpoint resolves the signed-in ByteBin identity from the access token; it does not accept the caller's identity from the request body.
- A user cannot look up or send a request to their own merchant code.
- Only the recipient (`to_user_id`) can accept or reject a request.
- Only pending requests can be handled; the status transition is guarded in the database.
- A rejected request may be sent again. Pending and accepted requests are not duplicated.
- A requester sees another user's library only after an accepted connection exists in the requester-to-owner direction.
- Only the owner can change per-repo visibility, and only for a viewer with an accepted connection; both checks live inside the write.
- Shared code viewing checks accepted-connection access and `repo_access` visibility server-side. The library UI alone is not the security boundary.
- Accepting a request grants read access through the code-view route, not repository mutation or push access.

## Key implementation files

| File | Responsibility |
|---|---|
| `client/src/features/dashboard/components/SeekingControlPanel.tsx` | Page heading and tab selection (Find by code, Requests, Connected libraries, Seeking Management). |
| `client/src/features/dashboard/components/StudentSeekingPanel.tsx` | Merchant-code lookup, profile preview, request sending. |
| `client/src/features/dashboard/components/DeveloperSeekingPanel.tsx` | Received/sent request lists, status filters, accept/reject actions. |
| `client/src/features/dashboard/components/ConnectedLibrariesPanel.tsx` | Accepted owners, shared repositories, view-code navigation. |
| `client/src/features/dashboard/components/SeekingManagementPanel.tsx` | Connected-user picker and per-repo visibility switches. |
| `client/src/features/dashboard/hooks/useSeekingManagement.ts` | Viewer list query, per-viewer access query, visibility mutation with cache patch. |
| `client/src/features/dashboard/api/connections.ts` | Browser API calls and connection data types (`getAcceptedViewers`, etc.). |
| `client/src/features/dashboard/api/repo.ts` | `getRepoAccess`, `setRepoAccess`, `RepoAccessEntry`. |
| `client/src/features/dashboard/hooks/useConnectionRequests.ts` | Request-list query and response mutation/cache refresh. |
| `client/src/app/api/connections/lookup/route.ts` | Authenticated merchant-code lookup. |
| `client/src/app/api/connections/requests/route.ts` | List requests and create/reopen a request; notify recipient. |
| `client/src/app/api/connections/requests/[id]/route.ts` | Recipient authorization, state transition, requester notification. |
| `client/src/app/api/connections/viewers/route.ts` | Accepted connections for the Seeking Management picker. |
| `client/src/app/api/repo/access/route.ts` | Read and toggle per-repo visibility for one connected viewer. |
| `client/src/server/db/connection.repository.ts` | `findMerchantProfileWithRequest`, `createConnectionRequestByMerchantCode`, `listConnectionRequests`, `respondToConnectionRequest`, `listAcceptedViewers`. |
| `client/src/server/db/repo-access.repository.ts` | `getRepoAccessForViewer`, `setProjectAccess`. |
| `client/src/server/db/project.repository.ts` | `listLibraryProjectsForUser`, `findProjectByIdForViewer` (ownership + connection + visibility in one query). |
| `client/src/app/api/repo/list/route.ts` | Assemble the library list and code-presence flags. |
| `client/src/app/api/repo/[projectId]/route.ts` | Authorize and load repository code for the viewer. |

## Current limits

- Merchant code is the discovery mechanism; the lookup endpoint returns only a limited public profile view.
- The shared-library list derives access from accepted requests sent by the viewer to the repository owner, then filters hidden repos through `repo_access`.
- Visibility is a per-repo, per-viewer boolean. There is no per-sub-repository or time-limited sharing yet.
- Code-presence checks depend on the file service/MongoDB. If a complete listing cannot be obtained, the route does not cache partial flags as a complete result.
- Shared library access is read-only. Editing, pushing, or changing repository ownership is outside this workflow.
