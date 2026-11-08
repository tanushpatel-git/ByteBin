# Auth Code Flow — ByteBin client

How authentication is wired in this app: which route exists, which file it lives in, which
function does what, and why it is built that way.

## Diagrams

Both are standalone HTML — open them in a browser, no build step or server needed.

| Diagram | Shows |
|---|---|
| [Auth architecture on PostgreSQL](../.archify/architecture-auth-postgres-20261006-194054/auth-postgres.html) | Component map: browser, apiFetch, auth routes, session service, rotation, the `pg` pool, Redis, the email Bloom filter, Firebase, and which boundary holds which secret |
| [Refresh token lifecycle](../.archify/sequence-auth-refresh-lifecycle-20261006-000935/auth-refresh-lifecycle.html) | One refresh call end to end, then the same old token replayed — rotation, the single-use lock, and the theft response |

## Reading guide

If you are new to this file, read in this order:

1. **§1** for the two-token model. Everything else follows from it.
2. **§2** as a lookup table when you need to find the file for a route.
3. **§3** for the server-side building blocks, then **§5** for a whole flow end to end.
4. **§9** before you change anything — it is the list of things that have already bitten us.

## Stack

Next.js 16 App Router (route handlers + edge `proxy.ts`), PostgreSQL via the `pg` driver,
`jsonwebtoken` for access tokens, `bcryptjs` for passwords, Upstash Redis as a read-through
session cache plus a Bloom filter for duplicate-email pre-checks, Firebase Auth for
Google/GitHub.

---

## 1. The core idea: two tokens, two very different homes

| | Access token | Refresh token |
|---|---|---|
| Format | JWT signed with `JWT_SECRET` | 48 random bytes, base64url |
| Lifetime | 15 min (`ACCESS_TOKEN_MAX_AGE`) | 7 days (`REFRESH_TOKEN_MAX_AGE`) |
| Lives in | JS memory only (a module variable) | `httpOnly` cookie `bb_refresh` |
| Read by JS? | Yes (that is the point) | **Never** — `httpOnly` |
| Sent as | `Authorization: Bearer <token>` | automatically by the browser |
| Stored server-side | not stored (stateless) | SHA-256 hash in `refresh_tokens` |
| Rotated? | No — just re-minted | Yes, single-use, on every refresh |

Source of truth for both sets of constants: `src/lib/session.ts:12-25`.

Two decisions worth internalising:

1. **The access token is never written to `localStorage`/`sessionStorage`.** It is a
   module-scoped variable in `src/lib/auth/auth-store.ts:10`. A page reload therefore logs you
   out of JS memory, and the app rebuilds the session from the cookie instead. An XSS payload
   cannot read a token that was never persisted.
2. **The refresh cookie is deliberately *not* named `token`.** The old API gateway forwarded
   `cookies.token` as a `Bearer` header to every downstream service, which would have leaked the
   long-lived token to the whole mesh. Renaming it to `bb_refresh` sidesteps that (see the
   comment at `src/lib/session.ts:8-12`).

---

## 2. Route → file map

Every route is a Next.js route handler under `src/app/api`.

| Method | Route | File | Handler |
|---|---|---|---|
| `POST` | `/api/auth/register` | `src/app/api/auth/register/route.ts` | `POST` — `route.ts:12` |
| `POST` | `/api/auth/login` | `src/app/api/auth/login/route.ts` | `POST` — `route.ts:7` |
| `POST` | `/api/auth/refresh` | `src/app/api/auth/refresh/route.ts` | `POST` — `route.ts:14` |
| `POST` | `/api/auth/logout` | `src/app/api/auth/logout/route.ts` | `POST` — `route.ts:12` |
| `GET` | `/api/auth/me` | `src/app/api/auth/me/route.ts` | `GET` — `route.ts:10` |
| `GET` | `/api/auth/sessions` | `src/app/api/auth/sessions/route.ts` | `GET` — `route.ts:8` |
| `DELETE` | `/api/auth/sessions/[id]` | `src/app/api/auth/sessions/[id]/route.ts` | `DELETE` — `route.ts:8` |
| `POST` | `/api/firebase/session` | `src/app/api/firebase/session/route.ts` | `POST` — `route.ts:10` |

Pages:

| Route | File | Notes |
|---|---|---|
| `/login` | `src/app/login/page.tsx:11` | renders `<AuthView mode="login" />` |
| `/register` | `src/app/register/page.tsx:11` | renders `<AuthView mode="register" />` |
| `/dashboard`, `/workspace` | — | listed as protected in `src/proxy.ts:5` |

All of the above are same-origin. The browser talks to `/api/...` on the Next server, and the
Next server owns the Postgres connection, the JWT secret, and the Firebase verification. No
secret ever reaches the browser.

---

## 3. Server-side building blocks

These all live in `src/server/auth/`, and the modules that touch a secret open with
`import "server-only"`. If a client component ever imports one of these, the build throws instead
of silently shipping a secret.

### `src/server/auth/session.ts` — password hashing + cookie writing

| Function | Line | What it does |
|---|---|---|
| `hashPassword(password)` | `session.ts:7` | `bcrypt.hash(password, 12)` |
| `comparePassword(password, hash)` | `session.ts:11` | `bcrypt.compare` |
| `setRefreshCookie(response, token)` | `session.ts:15` | writes `bb_refresh` with `refreshCookieOptions` |
| `clearRefreshCookie(response)` | `session.ts:20` | writes `bb_refresh` with `maxAge: 0` |

Both cookie helpers take and return the `NextResponse`, so a route can build a JSON response
and then attach the cookie in one expression.

### `src/server/auth/access-token.ts` — the JWT

| Symbol | Line | Notes |
|---|---|---|
| `ACCESS_TOKEN_TYPE = "access"` | `access-token.ts:7` | the `type` claim |
| `signAccessToken({ userId, role })` | `access-token.ts:23` | `issuer: "bytebin"`, `audience: "bytebin-api"` |
| `verifyAccessToken(token)` | `access-token.ts:31` | verifies signature **and** rejects any token whose `type !== "access"` |

Why the `type` claim: the access token is signed with the *same shared secret* that
`blog-service` already verifies, so downstream microservices keep working unchanged
(`access-token.ts:18-22`). The `type` claim is what stops a token minted for some other purpose
from being replayed at this API.

### `src/server/auth/refresh-token-secret.ts` — token generation and storage

| Function | Line | Notes |
|---|---|---|
| `generateRefreshToken()` | `refresh-token-secret.ts:4` | `randomBytes(48).toString("base64url")` → 384 bits of entropy |
| `hashRefreshToken(token)` | `refresh-token-secret.ts:13` | `sha256` hex digest |

The DB only ever sees the hash, so a database leak cannot be replayed against the API. SHA-256
(not bcrypt) is deliberate: the input is already 384 bits of entropy, so there is nothing to
brute-force, and the digest stays indexable for lookups.

### `src/server/auth/refresh-tokens.ts` — the session store (the important one)

| Function | Line | What it does |
|---|---|---|
| `issueRefreshToken(userId, context)` | `refresh-tokens.ts:67` | creates a `RefreshToken` row; returns the **raw** token |
| `rotateRefreshToken(token, context)` | `refresh-tokens.ts:90` | single-use rotation; returns a `RotateResult` |
| `findRefreshTokenUserId(token)` | `refresh-tokens.ts:157` | reads owner without rotating |
| `revokeRefreshToken(token, reason)` | `refresh-tokens.ts:167` | revokes one |
| `revokeAllRefreshTokens(userId, reason)` | `refresh-tokens.ts:176` | revokes every live session |
| `listActiveSessions(userId, currentToken?)` | `refresh-tokens.ts:263` | live sessions for the "your devices" UI, with the `current` flag computed in-query |
| `revokeSession(userId, sessionId)` | `refresh-tokens.ts:299` | revokes one device, scoped to the owner |
| `REFRESH_REUSE_GRACE_MS = 10_000` | `refresh-tokens.ts:13` | benign-replay window |

`RotateResult` is a discriminated union (`refresh-tokens.ts:19-25`) and every caller branches on
it — this is the heart of the design:

- **`ok`** — the token was live. It has been revoked, and a replacement was minted.
- **`race`** — the token was already rotated, but within 10 s. Treated as noise, not an attack.
- **`reused`** — an already-rotated token came back *after* the grace window. Assumed theft:
  `revokeAllRefreshTokens(record.user_id, "refresh-token-reuse")` kills every session, because if
  the token was stolen the attacker still has it (`refresh-tokens.ts:102-109`).
- **`invalid`** — unknown hash, or `expiresAt` in the past.

The single-use lock is the `revokedAt IS NULL` predicate on the claiming `UPDATE`. It runs in one
transaction alongside the replacement `INSERT` (`refresh-tokens.ts`):

```ts
const claim = await client.query(
  `UPDATE refresh_tokens
      SET revoked_at = now(), rotated_at = now(),
          replaced_by_token_hash = $2, revoke_reason = 'rotated', updated_at = now()
    WHERE id = $1 AND revoked_at IS NULL`,
  [record.id, nextHash],
);
if (claim.rowCount === 0) return { outcome: "race" };

const replacement = await client.query<{ id: string; expires_at: Date }>(
  `INSERT INTO refresh_tokens (user_id, token_hash, device_info, user_agent, expires_at, last_used_at)
   VALUES ($1, $2, $3, $4, $5, now())
   RETURNING id, expires_at`,
  [
    record.user_id,
    nextHash,
    context.deviceInfo || record.device_info,
    context.userAgent || record.user_agent,
    expiry(),
  ],
);
```

Both statements sit inside `withTransaction(async (client) => { … })`, and Postgres holds a row
lock on the claimed row for the rest of the transaction. If a concurrent refresh already claimed
the token, the `UPDATE` matches nothing, `rowCount` is `0`, and no replacement is minted. Without
this, one presented token would hand out two live tokens.

### `src/server/auth/get-session-user.ts` — bearer token → user

`getSessionUser(token)` — `get-session-user.ts:32`

1. no token → `null`
2. `verifyAccessToken(token)` — a throw (expired/tampered) becomes `null`
3. Redis read-through on `user:${userId}` (`SESSION_CACHE_TTL = 3600`, `get-session-user.ts:8`)
4. miss → `findUserById(userId)` → `toSessionUser` → cache

Because it hits the DB on a miss, a deleted account or a changed role stops being honoured
almost immediately instead of living for the full 15-minute token life. It is wrapped in React's
`cache()` so a single render/request only ever does this once.

`getSessionUserById(userId)` — `get-session-user.ts:50` — is the same lookup minus step 2, for the
refresh path. That path already holds the id from the rotated token row and has no access token to
verify (the one it would verify is exactly the expired one that triggered the refresh), so calling
`getSessionUser` with a bare uuid threw and every refresh 401'd. Both share one cached loader, so
the Redis key and projection live in one place.

### `src/server/auth/start-session.ts` — the one place a session is minted

`startSession(user, request)` — `start-session.ts:21`

```ts
const context = describeRequest(request);
const { token, sessionId } = await issueRefreshToken(user.id, context);
return { user, sessionId, refreshToken: token,
         accessToken: signAccessToken({ userId: user.id, role: user.role }),
         expiresIn: ACCESS_TOKEN_MAX_AGE };
```

Every sign-in path (password, register, social) funnels through this so they cannot drift apart.
The raw `refreshToken` in the returned `StartedSession` is *only* ever written to the httpOnly
cookie — never put in a response body (`start-session.ts:13-14`).

### `src/server/auth/request.ts` — shared request/response helpers

| Function | Line | What it does |
|---|---|---|
| `readBearerToken(request)` | `request.ts:11` | parses `Authorization: Bearer …`; the access token is *never* read from a cookie |
| `readRefreshCookie(request)` | `request.ts:21` | reads `bb_refresh` |
| `unauthorized(message?)` | `request.ts:25` | `401 { success: false, code: "unauthorized" }` |
| `serverError(error)` | `request.ts:29` | logs, returns a generic `500` |
| `resolveAccessTokenUser(request)` | `request.ts:38` | `getSessionUser(readBearerToken(request))` |
| `describeRequest(request)` | `request.ts:42` | `{ userAgent, deviceInfo: describeDevice(userAgent) }` |
| `sessionPayload(user, accessToken, expiresIn)` | `request.ts:51` | the shared success body |

### `src/server/auth/email-bloom.ts` — duplicate-email pre-check (register only)

| Function | Line | What it does |
|---|---|---|
| `EMAIL_BLOOM` | `email-bloom.ts:11` | `{ key: "bloom:emails", capacity: 1_000_000, errorRate: 0.01 }` — ~1.2 MB of bits, 7 probes |
| `emailMayBeRegistered(email)` | `email-bloom.ts:25` | one pipelined `GETBIT` per probe; `false` means "definitely new" |
| `recordRegisteredEmail(email)` | `email-bloom.ts:44` | one pipelined `SETBIT` per probe, after the insert succeeds |

Register asks the filter **before** it touches Postgres:

- **all seven bits set** → the email may exist → fall back to `findUserByEmail`. A row means
  `409`, returned **before** `hashPassword`, so a duplicate sign-up never pays the bcrypt cost.
  (A false positive costs exactly one query.)
- **any bit clear** → the email has never been registered → skip the `SELECT` and go straight to
  bcrypt + `INSERT`. That is the case the filter exists for: every genuinely new sign-up stops
  paying for a lookup it could not possibly find.
- **Redis unset or the call throws** → `emailMayBeRegistered` returns `true` (`email-bloom.ts:27`,
  `:36`) and the route does the lookup anyway.

Failing open is deliberate (`email-bloom.ts:17-24`): a wrong `false` would silently skip the
existence check, while a wrong `true` merely costs one query. The bit is only set after
`createUser` returns a row, and the unique index on `users.email` still settles the race the
filter cannot see — the filter is a cheap pre-check, never the authority.

Probes come from `src/server/cache/bloom.ts`: `bloomSizing` (`bloom.ts:24`) derives the optimal
bit count and probe count from capacity + error rate, and `bloomProbes` (`bloom.ts:41`) derives
the probe sequence with Kirsch–Mitzenmacher double hashing off one SHA-256 digest, so every
process computes the same bit positions for the same email.

### Supporting server files

| File | Symbol | Line |
|---|---|---|
| `src/server/db/connect.ts` | `connectDb()` (Pool, memoised on `global`), `query`, `queryOne`, `withTransaction` | `connect.ts:56` |
| `src/server/db/schema.ts` | `SCHEMA_STATEMENTS` — idempotent DDL for `users` and `refresh_tokens`, replayed on boot | `schema.ts:15` |
| `src/server/db/user.repository.ts` | `findUserByEmail`, `findUserById`, `createUser`, `attachFirebaseIdentity`, `updateUserAvatar`, `toSessionUser` (maps `id`/`navy_code`/`merchant_code`/`avatar_url` onto `SessionUser`) | `user.repository.ts:50` |
| `src/server/db/uuid.ts` | `isValidUuid()` — guards id parameters before they reach a `uuid` column | `uuid.ts:11` |
| `src/server/cache/redis.ts` | `getRedisClient()` — raw Upstash client, `null` if unconfigured; `cacheGet` / `cacheSet` — no-ops if Redis is unset | `redis.ts:21`, `:25`, `:37` |
| `src/server/cache/bloom.ts` | `bloomSizing`, `bloomProbes` — probe math shared by the email filter | `bloom.ts:24`, `:41` |
| `src/lib/device.ts` | `describeDevice(ua)` → `"Chrome 120 on macOS"` | `device.ts:38` |
| `src/lib/env/index.ts` | `serverEnv` (throws if a secret is missing), `publicEnv`, `isFirebaseClientConfigured` | `env/index.ts:14`, `:32`, `:45` |

Postgres has no TTL index, so expired refresh rows are swept by `pruneExpiredRefreshTokens()` on the
issue path — the delete is a no-op in practice and its failures are swallowed, because housekeeping
must never be the reason a sign-in fails.

---

## 4. Client-side building blocks

### `src/lib/auth/auth-store.ts` — the token vault

| Function | Line |
|---|---|
| `getAccessToken()` | `auth-store.ts:14` |
| `getAuthSnapshot()` | `auth-store.ts:18` |
| `setAuthSnapshot(next)` | `auth-store.ts:22` — mutates the variable, then notifies listeners |
| `subscribeToAuth(listener)` | `auth-store.ts:28` — returns an unsubscribe fn |

A plain module variable plus a `Set` of listeners. No React inside, so `apiFetch` can read the
token without being a hook.

### `src/lib/http/api-client.ts` — every network call goes through here

| Symbol | Line | Notes |
|---|---|---|
| `apiFetch<T>(path, init)` | `api-client.ts:17` | the main entry point |
| `request(...)` | `api-client.ts:34` | injects `Content-Type` + `Authorization`, sets `credentials: "same-origin"` |
| `parse<T>(response)` | `api-client.ts:47` | never throws on a non-JSON body |
| `refreshAccessToken()` | `api-client.ts:61` | **single-flight** guard |
| `performRefresh(attempt)` | `api-client.ts:75` | `POST /api/auth/refresh` |
| `bootstrapSession()` | `api-client.ts:101` | rebuilds the session after a reload |
| `NO_REFRESH_PATHS` | `api-client.ts:11` | login/register/refresh/logout |
| `isApiFailure(response)` | `api-client.ts:13` | type guard |

Three non-obvious behaviours:

1. **401 → refresh → replay, once.** `apiFetch` fires the request, and if it comes back `401`
   (and the path is not in `NO_REFRESH_PATHS`) it refreshes and replays the original request
   (`api-client.ts:19-28`). Without `NO_REFRESH_PATHS`, a wrong password would trigger a refresh
   attempt on every failed login.
2. **Single-flight refresh** (`api-client.ts:59-69`). Three parallel requests hitting 401 would
   each rotate the refresh token, and two of them would race into a *false* reuse-detection
   logout. `let inFlight` guarantees one refresh, awaited by all three.
3. **`refresh_retry` is retried exactly once** (`api-client.ts:83`). Another tab can slip a second
   refresh past the single-flight guard; the server answers `409 refresh_retry` and the cookie
   already holds the replacement, so one more attempt lands on a fresh token. `attempt < 1`
   stops it from looping.

Offline is treated as *not* an auth failure — `performRefresh`'s `catch` returns the token it
already had rather than logging the user out (`api-client.ts:91-94`).

### `src/lib/store/auth-slice.ts` — the React surface (Redux Toolkit)

There is no `AuthContext` any more. Auth state lives in the Redux store, and the token
deliberately does not.

| Symbol | Line |
|---|---|
| `bootstrapSessionThunk` | `auth-slice.ts:30` → `bootstrapSession()` on app mount |
| `signInThunk({ email, password })` | `auth-slice.ts:32` → `POST /api/auth/login` |
| `signUpThunk(registration)` | `auth-slice.ts:46` → `POST /api/auth/register` |
| `signInWithIdTokenThunk({ idToken, role? })` | `auth-slice.ts:60` → `POST /api/firebase/session` |
| `signOutThunk(scope)` | `auth-slice.ts:74` → `POST /api/auth/logout` |
| `adopt(user, accessToken)` | `auth-slice.ts:25` — writes the snapshot, returns an `AuthResult` |
| `sessionSnapshotChanged` | `auth-slice.ts:94` — mirrors token-store writes into Redux |
| `selectAuthUser` / `selectAuthReady` | `auth-slice.ts:114` / `auth-slice.ts:117` |

The slice state is just `{ user, ready }` (`auth-slice.ts:18-21`). The access token is
deliberately absent (`auth-slice.ts:13-17`): it lives in the module-scoped `auth-store`, so it
never reaches devtools or any serialised state. Redux mirrors the store purely so React
re-renders; the backend re-checks the token on every request regardless.

`signOutThunk` clears the snapshot in a `finally` (`auth-slice.ts:79-82`) — the access token is
dropped even if the network call failed, because the cookie is cleared server-side regardless.

### `src/lib/store/provider.tsx` — where the wiring lives

`StoreProvider` (mounted once in `src/app/layout.tsx:26`) owns the single store instance and the
two effects that used to sit in `AuthContext`:

- `provider.tsx:18-24` — `subscribeToAuth` → `sessionSnapshotChanged`, so React re-renders when
  `apiFetch` rewrites or drops the token.
- `provider.tsx:26-33` — dispatches `bootstrapSessionThunk()` exactly once, guarded by a ref so
  StrictMode's double-invoke cannot exchange the refresh cookie twice.

`ready` stays `false` until bootstrap settles (`auth-slice.ts:100-106`), which is what keeps
protected UI from flashing a signed-out state. Client components read the store through
`useAppDispatch` / `useAppSelector` (`src/lib/store/hooks.ts:8-9`), and sign-out UI goes through
`useSignOut` (`src/features/auth/hooks/useSignOut.ts:7`), which just dispatches `signOutThunk`
and exposes a `pending` flag.

### `src/features/auth/hooks/useAuthForm.ts` — form state

`useAuthForm(mode)` — `useAuthForm.ts:11`. One hook serves both pages; `mode === "register"`
decides whether name/role exist and which rules apply.

| Function | Line | Notes |
|---|---|---|
| `validateField(field, nextValue?)` | `useAuthForm.ts:20` | live per-field validation |
| `setValue(field, value)` | `useAuthForm.ts:37` | re-validates only *after* first submit |
| `handleBlur(field)` | `useAuthForm.ts:45` | re-validates on blur, post-submit |
| `validate()` | `useAuthForm.ts:52` | whole-form pass |
| `submit()` | `useAuthForm.ts:58` | validate → `dispatch(signUpThunk / signInThunk)` → surface `formError` |

The `submitted` flag (`useAuthForm.ts:16`) is what stops the form from shouting at someone while
they are still typing their email address for the first time.

### `src/features/auth/hooks/useSocialAuth.ts` — Google / GitHub

`useSocialAuth(mode, role)` — `useSocialAuth.ts:11`, with `signIn(providerKey)` at
`useSocialAuth.ts:16`:

1. `getFirebaseAuth()` — `src/lib/firebase/client.ts:7`
2. `signInWithPopup(firebaseAuth, provider)`
3. `getIdToken(credential.user, true)` — `true` forces a fresh token
4. map any Firebase error code through `SOCIAL_ERRORS` into human copy
5. `dispatch(signInWithIdTokenThunk({ idToken, ...(mode === "register" ? { role } : {}) }))` —
   the role is only sent on register, so signing in with Google can never rewrite an existing
   account's role

### Validation and copy

| File | Symbol | Line |
|---|---|---|
| `src/features/auth/lib/validation.ts` | `validateAuthField(field, values, isRegister)` | `validation.ts:20` |
| | `validateAuthForm(values, isRegister)` | `validation.ts:59` |
| | `AUTH_PATTERNS` (name/email/password regex) | `validation.ts:1` |
| | `AUTH_ROLES = ["student","developer"]` | `validation.ts:7` |
| `src/features/auth/lib/roles.ts` | `ROLE_OPTIONS` — label + hint per role | `roles.ts:9` |
| `src/features/auth/lib/messages.ts` | `PAGE_ERRORS` (from `?error=`) | `messages.ts:4` |
| | `SOCIAL_ERRORS` (Firebase codes → copy) | `messages.ts:17` |
| | `SOCIAL_PROVIDERS` | `messages.ts:11` |

`validation.ts` is imported by the *server* routes too (`register/route.ts:7`,
`firebase/session/route.ts:7`) to re-check the role against `AUTH_ROLES`. The client-side check
is UX only; the server never trusts it.

### UI components (`src/features/auth/components/`)

| File | Export | Line |
|---|---|---|
| `AuthView.tsx` | `AuthView({ mode, oauthError })` — the whole page | `AuthView.tsx:30` |
| | `resolveRedirect()` — reads `?redirect=`, defaults to `/dashboard` | `AuthView.tsx:25` |
| | `handleSubmit(event)` | `AuthView.tsx:37` |
| | `handleSocialSelect(provider)` | `AuthView.tsx:46` |
| `SocialAuthButtons.tsx` | default — Google + GitHub buttons | `SocialAuthButtons.tsx:37` |
| `PasswordField.tsx` | default — show/hide toggle | — |
| `RolePicker.tsx` | default — register-only radio group | `RolePicker.tsx:12` |
| `AuthSwitch.tsx` | default — "already have an account?" link | `AuthSwitch.tsx:7` |
| `AuthPitch.tsx`, `LegalNotice.tsx` | presentational | — |

`resolveRedirect` rejects anything not starting with a single `/` (`AuthView.tsx:26-27`) so a
crafted `?redirect=//evil.com` cannot turn the post-login navigation into an open redirect.

---

## 5. The flows, end to end

### 5.1 Register — `POST /api/auth/register`

`src/app/api/auth/register/route.ts:12`

```
Browser                   Next route handler                  Redis / PostgreSQL
  |  POST /api/auth/register   |                                 |
  |---------------------------->|                                 |
  |                             | trim + lowercase email          |
  |                             | AUTH_ROLES check on role        |
  |                             | emailMayBeRegistered() -------> Redis: 7 GETBITs
  |                             |   all set -> maybe: SELECT ---->| 409 if it exists
  |                             |   any clear -> definitely new   |
  |                             | hashPassword() (bcrypt, 12)     |
  |                             | INSERT INTO users (…) --------->| uuid, 23505 -> null
  |                             | recordRegisteredEmail() ------> Redis: 7 SETBITs
  |                             | startSession()                  |
  |                             |   issueRefreshToken() --------->| (hash only)
  |                             |   signAccessToken()             |
  |<----------------------------|                                 |
  |  { accessToken, expiresIn, user }                             |
  |  Set-Cookie: bb_refresh=<raw token>; HttpOnly                  |
```

The Bloom guard is the block at `route.ts:24-30`. A duplicate always lands in the "maybe" branch
(the bits were set when the account was created, and a Bloom filter has no false negatives), so
the `SELECT` that rejects it with `409` runs **before** `hashPassword` — a duplicate sign-up never
pays the bcrypt cost. The other rejection, `createUser` returning `null` when the unique index
settles a concurrent race (`route.ts:44-46`), happens after hashing; that is the one the filter
cannot see. On success `recordRegisteredEmail` (`route.ts:48`) arms the filter for next time, and
`setRefreshCookie(response, session.refreshToken)` (`route.ts:53`) attaches the cookie.

### 5.2 Login — `POST /api/auth/login`

`src/app/api/auth/login/route.ts:7`

Normalises the email, `findUserByEmail`, `comparePassword`, `startSession`, same response shape
as register.

One subtlety at `login/route.ts:18`: `!user?.password || !(await comparePassword(...))` — a
user with no password (social-only account) returns the same `401 Invalid credentials` as a
wrong password, so the endpoint cannot be used to enumerate which emails have password accounts.

### 5.3 Social sign-in — `POST /api/firebase/session`

`src/app/api/firebase/session/route.ts:10`

1. `verifyFirebaseIdToken(idToken)` — `src/lib/firebase/verify.ts:21`. Verifies against Google's
   live JWKS (`jose`'s `createRemoteJWKSet`), pins `audience` to the project ID and `issuer` to
   `https://securetoken.google.com/<projectId>`, rejects `email_verified === false`, and
   normalises the email to lowercase.
2. `findUserByEmail(profile.email)` — matches on email, not on `firebaseUid`, so a person who
   signed up with a password can later sign in with Google and land on the *same* account.
3. Existing → `attachFirebaseIdentity()` (`user.repository.ts`) to set `firebaseUid` +
   `authProvider`, role preserved. New → `createUser()`.
4. `startSession` + `setRefreshCookie`, identical to the password paths.

### 5.4 Refresh — `POST /api/auth/refresh`

`src/app/api/auth/refresh/route.ts:14`

```
Browser                     Route handler                     refresh_tokens
  |  POST (cookie rides along)  |                                 |
  |---------------------------->| readRefreshCookie()              |
  |                             | rotateRefreshToken() ----------->|
  |                             |   lookup by sha256(tokenHash)     |
  |                             |   race?    -> 409 refresh_retry   |
  |                             |   invalid? -> 401 no_session      |
  |                             |   reused?  -> revoke ALL, 401      |
  |                             |   ok?      -> revoke old, mint new |
  |                             | getSessionUserById(result.userId) |
  |                             | signAccessToken()                 |
  |<----------------------------|                                 |
  |  { accessToken, user } + Set-Cookie: bb_refresh=<rotated>     |
```

Every failure branch returns `code`, which the client branches on
(`api-client.ts:83`): `refresh_retry` → retry once, anything else → `setAuthSnapshot(null)`.
All three failure responses also `clearRefreshCookie` so a dead session leaves no stale cookie.

### 5.5 "Who am I" — `GET /api/auth/me`

`src/app/api/auth/me/route.ts:10` → `resolveAccessTokenUser(req)` → `getSessionUser`.

This endpoint answers authenticated "who am I" requests. On a page reload, the client restores
the session from `/api/auth/refresh`, whose server response already contains the validated user;
the bootstrap uses that response directly instead of making a second request here.

### 5.6 Page reload — `bootstrapSession`

`src/lib/http/api-client.ts:101`, triggered from `src/lib/store/provider.tsx:26-33`

```
Module variable wiped by the reload
        ↓
bootstrapSession()
        ↓  refreshAccessToken()  → POST /api/auth/refresh (cookie is still there)
        ↓  read validated user from auth-store snapshot
        ↓
setAuthSnapshot({ accessToken, user })  → sessionSnapshotChanged → React re-renders as "authenticated"
```

If there is no cookie, `performRefresh` returns `null`, `setAuthSnapshot(null)` runs, and the app
lands on `anonymous`.

### 5.7 Logout — `POST /api/auth/logout`

`src/app/api/auth/logout/route.ts:12`, body `{ "scope": "current" | "all" }`

- `current` → `revokeRefreshToken(presented, "logout")` + `clearRefreshCookie`
- `all` → `findRefreshTokenUserId(presented)` then `revokeAllRefreshTokens(userId, "logout-all")`
  + `clearRefreshCookie`

`all` deliberately resolves the owner from the **refresh token**, not the access token
(`logout/route.ts:21-22`) — "log out everywhere" has to work on a session whose access token has
already expired.

The client clears its own half either way (`auth-slice.ts:79-82`).

### 5.8 Device sessions

`GET /api/auth/sessions` (`sessions/route.ts:8`) calls `listActiveSessions(user.id, readRefreshCookie(req))`. The `current` flag is computed inside the same query — `COALESCE(token_hash = $2, false)`, with `$2` the SHA-256 hash of the presented cookie — so listing sessions is one round trip and the raw token is never compared or stored. There is no separate "which one is current" lookup (`findRefreshTokenSessionId` was removed).

`DELETE /api/auth/sessions/[id]` (`sessions/[id]/route.ts:8`) calls
`revokeSession(user.id, id)` — the `userId` comes from the caller's own token, so nobody can end
another user's sessions, and a non-uuid id short-circuits to `false`
(`refresh-tokens.ts`).

---

## 6. Route protection — and what it is *not*

`src/proxy.ts:15` is the Next 16 edge guard, registered by the file-name convention
(`src/proxy.ts`, no config key needed).

- `protectedRoutes = ["/dashboard", "/workspace", "/code"]` — `proxy.ts:5`
- `bypassPrefixes = ["/api", "/_next", "/favicon.ico"]` — `proxy.ts:6`

It only checks for the **presence** of `bb_refresh`. It cannot verify a signature at the edge
(no `node:crypto`, and the access token lives in the browser's memory anyway). Its whole job is
avoiding a redirect loop: it stops a signed-in user from seeing `/login`, and bounces an
anonymous user off `/dashboard` to `/login?redirect=<path>` (`proxy.ts:24-32`).

**The real security boundary is the bearer check inside every API route**, which runs regardless
of what `proxy.ts` does. Treat `proxy.ts` as UX, not as access control.

---

## 7. Environment

`src/lib/env/index.ts` splits secrets from public values. `serverEnv` getters `throw` if a
required variable is missing, so a misconfigured deploy fails loudly instead of signing tokens
with `undefined`.

| Variable | Where | Required |
|---|---|---|
| `DATABASE_URL` | `env/index.ts:15` | yes |
| `JWT_SECRET` | `env/index.ts:18` | yes |
| `UPSTASH_REDIS_REST_URL` / `..._TOKEN` | `env/index.ts:21`, `:24` | optional — caching disables itself and the register pre-check falls back to a lookup |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BACKEND_URL` | `env/index.ts:33-34` | optional |
| `NEXT_PUBLIC_FIREBASE_*` (6 values) | `env/index.ts:36-41` | required for Google/GitHub sign-in |

`isFirebaseClientConfigured` (`env/index.ts:45`) is what lets the social buttons fail with
"not set up on this environment yet" instead of a stack trace. See `.env.example`.

---

## 8. Tests

`npm test` (vitest, `vitest.config.mts`).

| File | Covers |
|---|---|
| `src/lib/http/api-client.test.ts` | `apiFetch` header behaviour, non-JSON bodies, network failure, 401→refresh→replay, single-flight, `NO_REFRESH_PATHS`, one-retry limit, `refresh_retry` retry + give-up, `bootstrapSession` |
| `src/lib/auth/auth-store.test.ts` | starts empty, token stays in a module variable (not browser storage), subscribe/unsubscribe |
| `src/server/auth/refresh-token-secret.test.ts` | token entropy/uniqueness, only the hash is stored, deterministic hashing for lookup |
| `src/server/cache/bloom.test.ts` | sizing picks the optimal bit/probe counts and trades bits for error rate; probes are deterministic, in range, and distinct; a filter never reports an un-added member and keeps false positives near the configured rate |
| `src/lib/session.test.ts` | cookie is not named `token`, `httpOnly`, `sameSite`, lifetimes, clearing via `maxAge: 0` |
| `src/lib/device.test.ts` | browser/platform parsing, Edge-before-Chrome precedence, unknown-UA fallback |
| `src/server/db/uuid.test.ts` | `isValidUuid` accepts real uuids and rejects Mongo ObjectIds, malformed values, and strings a looser check would pass through |
| `src/features/auth/lib/validation.test.ts` | per-field rules for register vs login, whole-form collection |

`npm run verify` runs `typecheck → lint → test → build`.

---

## 9. Things that will bite you

1. **The refresh token must never appear in a response body.** `startSession` returns it, but
   the only legal use is `setRefreshCookie`. `refresh/route.ts:57` is the correct pattern.
2. **Never read the access token from a cookie.** Only `readBearerToken` (`request.ts:11`). The
   whole point is that JS holds it and nothing else does.
3. **Adding a field to `SessionUser` means touching two files.** `src/server/db/user.repository.ts:6`
   (server) and `src/features/auth/types.ts:20` (client mirror). They are duplicates on purpose.
4. **Do not mint a session outside `startSession`.** Login, register, and social all share it so
   they cannot drift.
5. **Any new `401` route needs a thought about `NO_REFRESH_PATHS`** (`api-client.ts:11`).
6. **Adding a role means editing two lists.** `AUTH_ROLES` (`validation.ts:7`) for what the
   sign-up form offers, and the `role` `CHECK` constraint in `schema.ts` for what the DB accepts —
   plus `ROLE_OPTIONS` (`roles.ts:9`) for the copy. It is a `CHECK` and not a Postgres `ENUM`
   because `ALTER TYPE ... ADD VALUE` cannot run inside a transaction block.
7. **User ids are `uuid`.** Anything that takes an id from a client — `revokeSession` in
   particular — must pass `isValidUuid` first, or Postgres rejects the parameter with a cast
   error instead of the route returning a clean 404. The same value is the join key the other
   ByteBin services will need once their Mongo user schemas carry it; note that Mongo's `_id`
   must stay an `ObjectId`, so it belongs in a separate plain field there, not in `_id`.
8. **The schema is applied by the app on boot.** `connectDb` runs the idempotent DDL in
   `schema.ts` inside a transaction on first query. That is convenient locally, but a real deploy
   should own that migration explicitly so two instances cannot race to create it.
9. **Revoking a session does not kill the access token.** It stops the next refresh. A live
   access token is valid for up to 15 minutes; that is the accepted trade-off for stateless JWTs.
10. **The email Bloom filter is a pre-check, never the authority.** `emailMayBeRegistered` fails
    open — Redis down or unset means `true`, i.e. "ask Postgres" — and that direction is
    deliberate: failing closed would let a misconfigured Redis block sign-ups outright. The
    unique index on `users.email` is what actually guarantees one account per email; never drop
    it on the argument that the filter already checks. Keep the ordering too: read the filter
    before the lookup (`route.ts:27`) and write it only after the insert succeeds (`route.ts:48`) —
    a bit set for an account that was never created costs that email one extra `SELECT` every
    time it tries to sign up. `bloom:emails` has no TTL and is never cleared, so deleting an
    account leaves it answering "maybe" forever; that is fine, because a maybe is only ever a
    query, never an answer.
