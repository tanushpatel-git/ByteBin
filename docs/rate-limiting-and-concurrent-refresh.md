# Token Budget Rate Limiting & Concurrent Refresh Token Handling

## Overview

This document describes the token-bucket rate limiting architecture and the concurrency-safe single-use refresh token rotation implemented for the authentication flows. It explains:
- How per-IP and per-email token-bucket rate limits protect login/register/refresh/firebase endpoints.
- How refresh token rotation works under concurrency (advisory lock + single-use claim + one-active-session enforcement) and how it distinguishes benign races from theft/reuse/superseding.

## Architecture at a glance

```mermaid
flowchart LR
  B["Browser<br/>Next.js client<br/>in-memory access token + httpOnly refresh cookie"]

  subgraph APP["Next.js App (client/src)"]
    direction TB
    L["/api/auth/login"]
    R["/api/auth/register"]
    F["/api/firebase/session"]
    X["/api/auth/refresh"]
    O["/api/auth/logout"]
    M["Server Auth Modules<br/>rate-limit · rotation · session · tokens"]
    L -->|enforce + route| M
    R -->|enforce + route| M
    F -->|enforce + route| M
    X -->|rotate| M
    O -->|revoke| M
    M -.->|supersede + advisory lock| M
  end

  subgraph DATA["Data Stores"]
    RD[("Redis (Upstash)<br/>token buckets · cache")]
    PG[("PostgreSQL<br/>users · refresh_tokens · projects")]
  end

  FB["Firebase Auth<br/>ID token verify"]

  B -->|"POST /login · IP+email RL"| L
  B -->|"POST /register · IP+email RL"| R
  B -->|"POST /firebase/session · IP RL"| F
  B -->|"POST /refresh · cookie · IP RL"| X
  B -->|"POST /logout"| O
  M -->|"buckets/cache"| RD
  M -->|"tokens/users"| PG
  F -->|"verify ID token"| FB
```

An interactive version (pan/zoom, hover, dark mode) is rendered as a standalone HTML file:
[`auth-system-whole`](../client/.archify/architecture-auth-system-whole-20261017-143228/architecture-auth-system-whole-20261017-143228.html).

Reading it: every browser request hits a route, each route is rate-limited (`RL`) then routed into the auth core. The auth core owns the Redis token buckets/cache and the Postgres token/user rows, and the Firebase session route verifies the ID token out-of-band.

## 1. Token-Bucket Rate Limiting (Budget Architecture)

### Motivation
- Brute-force/credential stuffing on login and account enumeration/spam on register.
- Token grinding on `/api/auth/refresh` and abuse of `/api/firebase/session`.
- Goal: enforce per-client budgets with graceful fallback when Redis is absent (matches existing fail-soft patterns in the codebase).

### Components

| Component | File | Purpose |
|---|---|---|
| **Pure math + in-memory store** | [`src/server/cache/token-bucket.ts`](../client/src/server/cache/token-bucket.ts) | Pure token-bucket algorithm (continuous refill) and a per-process in-memory bucket map for fallback. Fully unit-testable. |
| **Server-only glue + Redis Lua** | [`src/server/auth/rate-limit.ts`](../client/src/server/auth/rate-limit.ts) | Policy mapping (scope → dimension rules), Redis-backed atomic consume via `EVAL`, in-memory fallback, key builders, `clientIp`, and `enforceRateLimit`. |
| **Policy + env overrides** | [`src/lib/env/index.ts`](../client/src/lib/env/index.ts) | `RATE_LIMIT_*` getters (cap windows baked by policy; capacities tunable per deployment). Documented in [`.env.example`](../client/.env.example). |

### Token Bucket (Continuous Refill)

- State per key: `{ tokens, updatedAt }` (millis).
- `refillPerMs = capacity / windowMs`.
- At consume time `t` (or current time): `tokens = min(capacity, tokens + max(0, t-updatedAt)*refillPerMs)`. Spend 1 if `tokens >= 1`, else reject with `retryAfterMs = ceil((1 - tokens)/refillPerMs)`.
- Refill is continuous (not fixed-window reset) — boundary bursts cannot double spend.
- Remaining and the next-token ETA are exposed; on Redis path returned via Lua.

#### Lua script (Redis atomic consume)

[`CONSUME_SCRIPT`](../client/src/server/auth/rate-limit.ts:48-75) runs `HGET` tokens/updatedAt, refills, decrements if possible, `HSET` new values, `PEXPIRE` to `windowMs`, returns `{ allowed, remaining, retryMs }`. Using `EVAL` makes read-modify-write atomic so two concurrent requests cannot both spend the last token.

### Keys & Dimensions

- Namespace: `ratelimit:${scope}:${dimension}:${value}` (via [`rateLimitKey`](../client/src/server/cache/token-bucket.ts:75-78)).
- Dimensions:
  - `ip` — derived from `x-forwarded-for` (first hop) falling back to `x-real-ip` or `"unknown"`. [`clientIp`](../client/src/server/auth/rate-limit.ts:129-142).
  - `email` — normalized (trimmed lowercased) email where available.
- Scopes and defaults (windows fixed; capacities override via env):
  - `login`: IP 10/15m, email 10/15m
  - `register`: IP 5/60m, email 5/60m
  - `refresh`: IP 60/1m (email not defined)
  - `firebase`: IP 20/15m (email not defined)

Env overrides: `RATE_LIMIT_DISABLED`, `RATE_LIMIT_LOGIN_IP/EMAIL`, `RATE_LIMIT_REGISTER_IP/EMAIL`, `RATE_LIMIT_REFRESH_IP`, `RATE_LIMIT_FIREBASE_IP`.

### Enforcement Flow

1. **IP-first guard** (cheap): call `enforceRateLimit(scope, [{dimension:'ip', value: clientIp(req)}])` before parsing body or doing heavy work. Returns `429` + `Retry-After` and `{ success:false, message:"Too many attempts. Please try again later.", code:"rate_limited" }` if blocked.
2. **Body parse/validation/normalize** as normal.
3. **Email guard** (where applicable): `enforceRateLimit(scope, [{dimension:'email', value: normalizedEmail}])` before DB/bcrypt (stops credential stuffing per address).
4. **Proceed** to business logic.

Handlers wired:
- [`/api/auth/login`](../client/src/app/api/auth/login/route.ts:7-55)
- [`/api/auth/register`](../client/src/app/api/auth/register/route.ts:15-77)
- [`/api/auth/refresh`](../client/src/app/api/auth/refresh/route.ts:16-73)
- [`/api/firebase/session`](../client/src/app/api/firebase/session/route.ts:12-65)

### Storage & Fallback

- If `UPSTASH_REDIS_REST_URL/TOKEN` unset → `getRedisClient()` returns `null`. On consume: if Redis configured and `EVAL` succeeds, use Redis bucket; on Redis error **fall through to in-memory** (never fail open). If `RATE_LIMIT_DISABLED` true → allow all. In-memory buckets are per-process and pruned lazily (map sweep when large/stale) — weaker in multi-instance deployments but strictly safer than disabling the guard.
- Client path treats `rate_limited` specially: [`api-client.ts:81-87`](../client/src/app/api/auth/refresh/route.ts#L81-87) on refresh 429 `code:"rate_limited"` **does not** `setAuthSnapshot(null)` (keeps current token; treated as transient like a transient network error). Other 429s surface normally.

### Tests

- [`token-bucket.test.ts`](../client/src/server/cache/token-bucket.test.ts) — math, refill, retryAfter, in-memory behavior, key namespacing.
- [`rate-limit.test.ts`](../client/src/server/auth/rate-limit.test.ts) — IP extraction, in-memory fallback path, disabled flag, 429 shape with `Retry-After`, dimensions that are not defined for a scope are ignored.
- [`api-client.test.ts`](../client/src/lib/http/api-client.test.ts) — includes a case asserting refresh returning `rate_limited` preserves the session.

## 2. Concurrent Refresh Token Handling (Single-Use + One Active Session)

### Goals
- Single-use rotation: presenting a token mints a fresh one and revokes the old; re-presenting the old token is detectable.
- Coalesce legitimate parallel refreshes (same token across in-flight requests) without false "theft" kills.
- "One active session per account": a newer refresh/sign-in supersedes older sessions from other devices/tabs (prevents the same account from issuing two live tokens simultaneously and surfaces a clear `session_superseded` state).
- Avoid deadlocks under cross-transaction concurrency.
- Distinguish three replay cases explicitly: benign `race`, `superseded`, `reused` (theft).

### Data Model (relevant fields)

[`refresh_tokens`](../client/src/server/db/schema.ts:44-64):
- `token_hash` (UNIQUE) — SHA-256 of opaque 384-bit refresh token
- `user_id` (FK → users, index) — account owner
- `expires_at`, `last_used_at`, `revoked_at`, `revoke_reason`, `rotated_at`, `replaced_by_token_hash`
- `device_info`, `user_agent`, `created_at`, `updated_at`

Opaque tokens: [`generateRefreshToken`](../client/src/server/auth/refresh-token-secret.ts:4-6) `randomBytes(48).base64url()`; stored hashed as SHA-256 hex.

### Outcomes

[`RotateResult`](../client/src/server/auth/refresh-tokens.ts:27-39):
- `ok` — minted new token, returned to client (Set-Cookie), old row revoked as `rotated`, others superseded
- `race` — presented token was rotated very recently (inside grace). Caller should retry once with the new cookie held by browser (benign duplicate submit).
- `reused` — presented token revoked outside grace or due to theft classification → **revoke entire session family** for that user (`refresh-token-reuse`), return 401
- `superseded` — presented token was retired by a newer session (reason `superseded`) → do **not** revoke family; return 401 `session_superseded` (this older caller is logged out)
- `invalid` — not found or expired

### Concurrency Controls

1. **Transaction-scoped advisory lock per account**: `withAccountLock(userId, work)` opens a transaction and runs [`SELECT pg_advisory_xact_lock(hashtext($1::text))`](../client/src/server/auth/refresh-tokens.ts:90-95). This serializes all rotations/issues for that `user_id`, prevents cross-transaction deadlocks when revoking other tokens, and guarantees a consistent read under contention. Advisory locks auto-release on COMMIT/ROLLBACK.
2. **Single-use claim**: after re-reading the row under lock, [`UPDATE ... WHERE id=$1 AND revoked_at IS NULL`](../client/src/server/auth/refresh-tokens.ts:180-189) sets `revoked_at=now()`, `rotated_at=now()`, `replaced_by_token_hash=nextHash`, `revoke_reason='rotated'`. If `rowCount === 0`, another tx already claimed it → return `race`.
3. **Supersede others before/after as appropriate**: on successful rotation, [`revokeAllRefreshTokens(record.user_id, SUPERSEDE_REASON, client)`](../client/src/server/auth/refresh-tokens.ts:191-194) retires every other active token (so the replacement is the only live one). On new sign-in ([`issueRefreshToken`](../client/src/server/auth/refresh-tokens.ts:115-135)), `revokeAllRefreshTokens` with `superseded` is called under the same lock before inserting the new token — enforcing one active session at sign-in time too.

### Two clients at once (what "simultaneous" means)

There are two very different "two browsers at the same time" cases. They are handled by two different mechanisms: a client-side single-flight for the **same browser**, and a server-side advisory lock + one-active-session for **two devices**.

#### Case A — two tabs in the *same* browser (shared cookie jar)

Both tabs share one refresh cookie, but each tab has its own JS module, so the in-tab `inFlight` guard ([`api-client.ts:59-69`](../client/src/lib/http/api-client.ts#L59-L69)) does **not** dedupe across tabs. Both fire `POST /api/auth/refresh` with the same token; the account advisory lock serializes them so only one actually rotates. The loser gets a benign `race` → `409 refresh_retry`, and its single retry picks up the replacement cookie the winner already set (cookie jar is shared).

```mermaid
sequenceDiagram
    autonumber
    participant TA as Tab A (401 in flight)
    participant TB as Tab B (401 in flight)
    participant SRV as /api/auth/refresh
    participant DB as Postgres

    Note over TA,TB: same cookie jar, separate in-flight guards
    TA->>SRV: POST /refresh (cookie = T1)
    TB->>SRV: POST /refresh (cookie = T1)
    SRV->>DB: pg_advisory_xact_lock(account) — serialise
    Note over SRV,DB: Tab A wins the lock
    SRV->>DB: T1 not revoked → rotate: T1.revoked_at=now ("rotated"), mint T2
    SRV-->>TA: 200 ok + Set-Cookie T2
    Note over SRV,DB: Tab B acquires the lock next
    SRV->>DB: T1 revoked, rotated ≤ 10s ago → "race"
    SRV-->>TB: 409 refresh_retry
    Note over TB: cookie jar now holds T2 (shared)
    TB->>SRV: retry once (cookie = T2)
    SRV->>DB: rotate T2 → mint T3
    SRV-->>TB: 200 ok + Set-Cookie T3
```

#### Case B — two *different* browsers / devices (separate cookie jars)

Each device holds its own token for the same account. "One active session per account" means the newest sign-in or refresh retires the others with reason `superseded` under the same account lock. The older device fails **alone** on its next refresh (`401 session_superseded`, family **not** revoked); a stolen-token replay instead hits the `reused` branch, which revokes the **entire** family.

```mermaid
sequenceDiagram
    autonumber
    participant B1 as Browser 1
    participant B2 as Browser 2
    participant SRV as Server
    participant DB as Postgres

    Note over B1,B2: separate cookie jars, same account
    B1->>SRV: sign in → issue T1
    SRV->>DB: lock(account); revoke others; insert T1
    B2->>SRV: sign in → T2
    SRV->>DB: lock(account); revoke others (T1 → "superseded"); insert T2
    Note over DB: only T2 is live
    B1->>SRV: POST /refresh (cookie = T1)
    SRV->>DB: T1 revoked, reason "superseded"
    SRV-->>B1: 401 session_superseded → Browser 1 signed out
    B2->>SRV: POST /refresh (cookie = T2)
    SRV-->>B2: 200 ok (rotated to T3)
    Note over B1,B2: contrast — replayed rotated token after the 10s grace → 401 reused, whole family revoked
```

### Replay Classification

[`classifyRevokedReplay(record, now)`](../client/src/server/auth/refresh-tokens.ts:75-83) returns one of `race|superseded|reused`:

- If `revoke_reason === 'superseded'` → `superseded` (newer session elsewhere retired this one; fail this caller alone).
- Else if token is revoked and `rotated_at` is set **and** `now - revoked_at <= REFRESH_REUSE_GRACE_MS` (10s) → `race` (benign duplicate submit within grace).
- Else → `reused` (revoked for another reason and/or outside grace window).

Grace window: [`REFRESH_REUSE_GRACE_MS = 10_000`](../client/src/server/auth/refresh-tokens.ts:13). This matches the "several in-flight requests" case and is the main lever to avoid false positives while still catching stolen-token replays.

### End-to-End Flows

#### Refresh (`POST /api/auth/refresh`)
1. **IP rate limit** (scope `refresh`, per-IP 60/1m) — before reading cookie.
2. Read `bb_refresh` cookie via [`readRefreshCookie`](../client/src/server/auth/request.ts:21-23).
3. Call [`rotateRefreshToken(presented, describeRequest(req))`](../client/src/app/api/auth/refresh/route.ts:23).
4. Map outcomes:
   - `race` → `409 { success:false, message:"Refreshing session.", code:"refresh_retry" }` (no Set-Cookie). Client retries once with new cookie.
   - `invalid` → `401 { code:"no_session" }` + clear cookie.
   - `reused` → `401 { code:"token_reused", message:"Your session was ended for security reasons." }` + clear cookie; **family already revoked** server-side.
   - `superseded` → `401 { code:"session_superseded", message:"Your account was signed in on another device. Please sign in again." }` + clear cookie; **family not revoked** (only this token was superseded).
   - `ok` → load user via [`getSessionUserById`](../client/src/app/api/auth/refresh/route.ts:47), sign new access token, return body with `sessionPayload` + [`setRefreshCookie`](../client/src/server/auth/session.ts) with new token.
5. Errors → `serverError`.

#### Sign-in paths (login/register/firebase)
- [`startSession`](../client/src/server/auth/start-session.ts:21-32) calls [`issueRefreshToken`](../client/src/server/auth/refresh-tokens.ts:115-135) which, under account lock, **revokes all existing active tokens with reason `superseded` before inserting the new one**. This means signing in on a new device signs the old one out (consistent with "one active session per account"). Login also blocks if a refresh cookie is present for the same browser (`409`) to avoid creating a second session in one browser.
- Rate limits applied per scope before body/DB work (IP first, email second where available).

#### Logout
- `scope:"current"` → [`revokeRefreshToken`](../client/src/server/auth/refresh-tokens.ts:205-214) (revokes the presented token, reason `logout`).
- `scope:"all"` → resolve owner via [`findRefreshTokenUserId`](../client/src/server/auth/refresh-tokens.ts:195-203) and [`revokeAllRefreshTokens`](../client/src/server/auth/refresh-tokens.ts:216-234) (reason `logout-all`).

### Client-side coordination (relevant)
- [`api-client.ts`](../client/src/lib/http/api-client.ts) uses a module-scoped `inFlight` promise so parallel 401s share one `/api/auth/refresh` call (same-tab single-flight). On `refresh_retry` (409) it retries **once** (and will send the browser's updated cookie on retry). On `rate_limited` (429) it **preserves** the current access token instead of logging out.
- `bootstrapSession` uses the refresh result snapshot (no extra `/api/auth/me` call after refresh).

### Tests covering concurrency semantics
- [`refresh-tokens.test.ts`](../client/src/server/auth/refresh-tokens.test.ts) — `classifyRevokedReplay` for superseded/race/reused cases (pure).
- [`api-client.test.ts`](../client/src/lib/http/api-client.test.ts) — cross-cutting: single-flight sharing, retry-once for `refresh_retry`, giving up after second `refresh_retry`, **keeps session on `rate_limited`**, handles missing cookie → logout, bootstrap behavior.

## 3. Operational Notes

- **Grace window tuning**: 10s is conservative for legitimate cross-request races. If you see frequent `race` → client retry succeeds, that's expected. If legitimate users hit `reused` (theft path), check clock skew and whether cross-tab refreshes are very slow; consider increasing slightly or adding cross-tab coalescing (BroadcastChannel) in `api-client.ts` to share the in-flight refresh across tabs.
- **Advisory lock keying**: uses `hashtext(user_id::text)` (int4). Collisions across different UUIDs are possible but rare and only create harmless unnecessary serialization. PostgreSQL advisory xact locks auto-release on commit/rollback.
- **Supersede on sign-in**: signing in anywhere else ends other sessions. If you want to allow multiple concurrent sessions per account, remove the `revokeAllRefreshTokens(..., SUPERSEDE_REASON, ...)` call inside `issueRefreshToken` (or gate it behind config). The refresh-path supersede is the main guard against the "two browsers both succeed" case you asked for.
- **Redis optional**: rate limits degrade to in-memory per process when Redis is absent. For production multi-replica, prefer configuring Upstash Redis so budgets are global, and set `RATE_LIMIT_REQUIRE_SHARED_STORE=true` so a deploy that intends a shared store fails loudly instead of silently enforcing a per-replica budget.
- **No audit table**: the pre-existing `auth_audit_logs` you saw in the DB is a leftover from a previous iteration (not created/used by current code). It's harmless; drop it manually if you want (`DROP TABLE IF EXISTS auth_audit_logs;`).
- **Security**: refresh tokens are opaque 384-bit, stored hashed (SHA-256), httpOnly SameSite=lax, secure in production, rotated on every use, and family revoked on theft/reuse outside grace. Access tokens are JWT, short-lived (15m), never stored in cookies/localStorage (memory-only in client).
- **Throttling before expensive work**: IP limit before body parse; email limit before `findUserByEmail`/bcrypt — closes unauthenticated bcrypt DoS and reduces credential stuffing cost.

## 4. Gateway Rate Limiting for Push/Update (paid endpoints)

`POST /api/push/execute` and `PUT /api/update/execute` fan out to the LLM providers, so they are the
cost surface. The **api-gateway** is the single ingress for both the CLI and the web editor, so the
guard lives there rather than only in the Next.js route ([`api-gateway/src/lib/rate-limit.js`](../api-gateway/src/lib/rate-limit.js),
bucket in [`token-bucket.js`](../api-gateway/src/lib/token-bucket.js)).

- **Two dimensions per scope**: the caller's IP (first `x-forwarded-for` hop, socket fallback) and a
  SHA-256 hash of the bearer token. The token dimension stops one credential hammering the endpoint
  from many addresses; the hash is a **budget key only** — the gateway does not verify tokens
  (llms-service does), so it is never treated as identity.
- **Defaults** (per 60s, tunable via env `RATE_LIMIT_<SCOPE>_<DIMENSION>`): push `30`/IP and `20`/token;
  update `60`/IP and `30`/token. `RATE_LIMIT_DISABLED=true` turns them off.
- **Rejection shape** matches the auth limiter: `429` with `Retry-After` and
  `{ success:false, message, code:"rate_limited" }`.
- The bucket store is **process-local** (no shared cache in the gateway): a multi-replica gateway
  enforces one budget per replica. Fine for a single gateway process; a shared store would be needed
  to make it global.

Tests: [`api-gateway/src/lib/rate-limit.test.js`](../api-gateway/src/lib/rate-limit.test.js) (run with
`npm test` in `api-gateway/`).

## 5. Request Body Limit

The gateway and llms-service parse JSON with a configurable `JSON_BODY_LIMIT` (default `10mb`) because
a code push replaces a repo's whole file set — Express's 100kb default would reject large pushes with
a `413` before they reach llms-service.
