# Delete Repo — code flow

Deleting a repo (or a single sub repo) is a four-layer request:

```
Browser → Next.js route (BFF) → api-gateway → file-service → MongoDB
```

The Next.js route also owns the Postgres mirror and the Redis cache cleanup, because those
are the layers that live in the client app.

There are two variants, chosen by whether `subFileName` is present in the request body:

- **Whole-repo delete** — removes the Mongo document (and every sub it holds), the Postgres
  project row, and the caches for that project.
- **Sub-repo delete** — removes only the one sub from the Mongo document and its name from the
  Postgres `sub_repo` array. The main repo (document, row, code id) is deliberately left intact.

## High-level flow

```mermaid
flowchart TD
  A["LibraryPanel<br/>removeMain() / removeSub()"] --> B["useDeleteRepo().remove<br/>(TanStack useMutation)"]
  B --> C["api/repo.ts deleteRepo<br/>POST /api/repo/deleteRepo"]
  C --> D["Next.js route<br/>app/api/repo/deleteRepo/route.ts"]

  D --> E["resolveAccessTokenUser<br/>verify JWT + user:{id} cache"]
  E --> F["findProjectByUserAndName<br/>(Postgres SELECT)"]
  F --> G["fetch BACKEND_URL/api/repo/deleteRepo<br/>{ userId, mainFileName, subFileName }"]

  G --> H["api-gateway deleteRepo<br/>(axios pass-through)"]
  H --> I["file-service validateDeleteRepo<br/>(userId + mainFileName)"]
  I --> J{"subFileName?"}

  J -->|yes| K["findOneAndUpdate<br/>$pull collections_files"]
  J -->|no| L["findOneAndDelete<br/>whole Mongo document"]

  K --> M["{ success: true }"]
  L --> M

  M --> N{"subFileName?"}
  N -->|yes| O["removeProjectSubRepo<br/>(Postgres array_remove)"]
  N -->|no| P["deleteProjectsByUserAndName<br/>(Postgres DELETE)"]

  O --> Q["invalidateLibraryCache<br/>DEL lib:flags + lib:code"]
  P --> Q
  Q --> R["clearRagIndexMarker<br/>DEL rag:idx"]
  R --> S["Next route returns { success, message }"]
  S --> T["LibraryPanel updates local state<br/>+ toast"]
```

## Sequence (with returned values)

```mermaid
sequenceDiagram
  autonumber
  participant U as LibraryPanel (browser)
  participant API as deleteRepo (api/repo.ts)
  participant R as Next route (/api/repo/deleteRepo)
  participant PG as Postgres (project.repository)
  participant GW as api-gateway
  participant FS as file-service
  participant M as MongoDB
  participant RD as Redis (Upstash)

  U->>U: window.confirm(...)
  U->>API: remove({ mainFileName, subFileName? })
  API->>R: POST /api/repo/deleteRepo (Bearer token)

  R->>RD: GET user:{id}
  alt cache miss
    R->>PG: findUserById(userId)
  end
  R->>PG: findProjectByUserAndName(user.id, mainFileName)
  PG-->>R: project (id, name, ...)

  R->>GW: POST /api/repo/deleteRepo {userId, mainFileName, subFileName?}
  GW->>FS: POST /api/repo/deleteRepo
  FS->>FS: validateDeleteRepo (userId, mainFileName)
  alt subFileName present
    FS->>M: findOneAndUpdate($pull collections_files.sub_url)
  else whole repo
    FS->>M: findOneAndDelete({ownerId, main_url})
  end
  M-->>FS: deleted / updated doc
  FS-->>GW: { success, message }
  GW-->>R: { success, message }

  alt subFileName present
    R->>PG: removeProjectSubRepo (array_remove)
  else whole repo
    R->>PG: deleteProjectsByUserAndName (DELETE)
  end

  R->>RD: DEL lib:flags:{user}
  R->>RD: DEL lib:code:{user}:{project}
  R->>RD: DEL rag:idx:{user}:{project}
  R-->>API: { success, message }
  API-->>U: { success, message }
  U->>U: removeRepo / removeSubFromRepo + toast
```

## Data ownership

| Concern | Owner | Operation |
| --- | --- | --- |
| Repo content + subs | MongoDB (file-service) | `findOneAndDelete` / `findOneAndUpdate` `$pull` |
| Project row + sub list | Postgres (Next route) | `DELETE` / `array_remove` UPDATE |
| Library flags + repo-code cache | Redis (Next route) | 2 `DEL`s |
| RAG index marker | Redis (Next route) | 1 `DEL` |

## Sub-delete vs whole-delete

```mermaid
flowchart LR
  subgraph Sub["Sub-repo delete (subFileName set)"]
    S1["Mongo: $pull one collections_files entry"] --> S2["Postgres: array_remove sub_repo name"]
    S2 --> S3["Redis: DEL lib:flags, lib:code, rag:idx"]
  end

  subgraph Whole["Whole-repo delete (no subFileName)"]
    W1["Mongo: findOneAndDelete document<br/>(drops all subs with it)"] --> W2["Postgres: DELETE project row"]
    W2 --> W3["Redis: DEL lib:flags, lib:code, rag:idx"]
  end
```

## Key design notes

- **Postgres follows Mongo, it does not own content.** The backend (Mongo) delete is confirmed
  first; only then is the Postgres row mirrored. A failed Mongo delete leaves Postgres intact.
- **`findProjectByUserAndName` runs before the Postgres delete** so the `project.id` is still
  known when building the cache keys to invalidate.
- **Sub delete never drops the main document or row** — the main repo's code id must stay stable
  for `byte push`.
- **Cache invalidation is unconditional on flags, targeted on code.** `lib:flags:{user}` is always
  dropped; the repo-code and RAG keys are dropped only when the project id was resolvable.

## Reference (code map)

| Layer | File |
| --- | --- |
| Client trigger | `client/src/features/dashboard/components/LibraryPanel.tsx` (`removeMain`, `removeSub`) |
| Client hook | `client/src/features/dashboard/hooks/useDeleteRepo.ts` |
| Client API | `client/src/features/dashboard/api/repo.ts` (`deleteRepo`) |
| Next route | `client/src/app/api/repo/deleteRepo/route.ts` |
| Postgres | `client/src/server/db/project.repository.ts` (`deleteProjectsByUserAndName`, `removeProjectSubRepo`, `findProjectByUserAndName`) |
| Cache | `client/src/server/cache/library.ts` (`invalidateLibraryCache`), `client/src/server/cache/rag.ts` (`clearRagIndexMarker`) |
| Gateway | `api-gateway/src/features/repo/repo.controller.js` (`deleteRepo`), `repo.routes.js` |
| File service | `file-service/src/features/repo_management/repoDelete/repoDelete.route.js`, `repoDelete.controller.js`, `repoDelete.middleware.js` |
