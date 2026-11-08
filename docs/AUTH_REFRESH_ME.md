# How /api/auth/refresh and /api/auth/me work

## High level
- Access token = short-lived, in-memory only (JS). Sent as `Authorization: Bearer <token>`. Never stored in localStorage/cookie.
- Refresh token = long-lived, httpOnly secure cookie named `bb_refresh` (sameSite=lax, path=/). Stored hashed server-side (session record). Rotated on every successful use.
- "Connected to a session" means: (1) the browser has a valid `bb_refresh` httpOnly cookie, and (2) the backend can validate/rotate that refresh token to mint a new access token. The access token is what proves identity on API calls; `/api/auth/me` validates it against the DB.
- Auth snapshot (in-memory) is `{ accessToken, user }` (`src/lib/auth/auth-store.ts`). Redux mirrors `user` + `ready` only (token never in Redux). `StoreProvider` bootstraps once on mount.

## Cookie
- Name: `bb_refresh` (`src/lib/session.ts`)
- Set via `setRefreshCookie(res, token)`: httpOnly, `secure = (NODE_ENV==='production')`, sameSite="lax", path="/", maxAge=REFRESH_TOKEN_MAX_AGE (7d)
- Cleared via `clearRefreshCookie(res)`: same attrs with maxAge=0
- Cookie is sent automatically by browser on same-origin requests (so refresh call with `credentials: "same-origin"` includes it).

## Server utilities
- `readRefreshCookie(req: NextRequest)` (`src/server/auth/request.ts`) -> cookie value or undefined
- `rotateRefreshToken(presented, context)` (`src/server/auth/refresh-tokens.ts`) -> validates+rotates the refresh token. Returns: `"ok" | "invalid" | "reused" | "race"`. On `"ok"` gives `{ userId, token }` (new rotated refresh token). Rotation means the presented token is consumed and a replacement is issued (single-use semantics). 
- `signAccessToken({ userId, role })`, `ACCESS_TOKEN_MAX_AGE` (`src/server/auth/access-token.ts`)
- `getSessionUserById(userId)` / `getSessionUser(bearer)` (`src/server/auth/get-session-user.ts`) -> DB-backed SessionUser (role changes/deletions take effect immediately)
- `sessionPayload(user, accessToken, expiresIn)` -> shared response shape for session handoffs

## POST /api/auth/refresh (what it does and when it runs)
Route: `src/app/api/auth/refresh/route.ts`. This is the only endpoint that directly consumes the `bb_refresh` cookie to mint new access tokens.

Flow:
1. Read cookie. Missing -> 401, clear cookie, code `no_session` ("no active session").
2. `rotateRefreshToken(presented, describeRequest(req))` validates the hashed refresh token (family, expiry, reuse, device context). 
   - `race`: concurrent rotations detected (another call already rotated this token). Returns 409 with code `refresh_retry` and message "Refreshing session." (client retries once). This happens when multiple requests hit 401 simultaneously.
   - `invalid`: token not found/expired/invalid for this context -> 401, clear cookie, code `no_session` ("Your session has expired.").
   - `reused`: token reuse detected (a rotated token was presented again) -> 401, clear cookie, code `token_reused` ("Your session was ended for security reasons."). Server may revoke the whole token family on reuse.
   - `ok`: rotation succeeded. New token issued (cookie must be set to this new token). Load user via `getSessionUserById(result.userId)`. If user no longer exists -> 401, clear cookie. Else respond 200 with `sessionPayload(user, accessToken, expiresIn)` and `setRefreshCookie(res, result.token)` (sets the rotated refresh token).

Effect: every successful refresh rotates the session's refresh token and issues a fresh short-lived access token. That rotation is global to the session (cookie is shared by all tabs/windows for same origin). Reuse detection protects against stolen/ replayed refresh tokens.

## GET /api/auth/me (what it does)
Route: `src/app/api/auth/me/route.ts` (force-dynamic)
1. `resolveAccessTokenUser(req)` reads `Authorization: Bearer <token>` (`readBearerToken`) and calls `getSessionUser(token)`.
2. No/invalid access token -> 401 `{ success:false, code:"unauthorized", message:"Not authenticated" }`.
3. Valid -> 200 `{ success:true, user }`. This is DB-backed (reflects role changes/deletions immediately).

"Connect with session": after you have an access token (from refresh/login), calling `/api/auth/me` confirms the session/user is still valid and returns the canonical user state.

## GET /api/auth/sessions (device list)
Route: `src/app/api/auth/sessions/route.ts` (force-dynamic)
1. `resolveAccessTokenUser(req)` authenticates the caller.
2. `listActiveSessions(user.id, readRefreshCookie(req))` returns every live session for the account in **one query**.
3. The `current` flag is computed inside that query as `COALESCE(token_hash = $2, false)`, where `$2` is the SHA-256 hash of the presented `bb_refresh` cookie. The raw token is never stored or compared.
4. Response: `{ success:true, sessions:[{ id, deviceInfo, createdAt, lastUsedAt, expiresAt, current }] }`.

There is no separate "which session is current" lookup any more (`findRefreshTokenSessionId` was removed); the route passes the cookie value straight to `listActiveSessions`, and the returned list marks "this device" itself.

## When does /api/auth/refresh run (everywhere)?
`/api/auth/refresh` runs **whenever the client needs a fresh access token** because the current in-memory access token is missing/expired or rejected.

Triggers:
- **Page load/bootstrap**: `bootstrapSession()` (`src/lib/http/api-client.ts`) calls `refreshAccessToken()` immediately after app mounts (StoreProvider runs `bootstrapSessionThunk()` once). This uses the httpOnly `bb_refresh` cookie to get a fresh access token and then calls `/api/auth/me` to get DB-backed user.
- **Per API call auto-refresh**: `apiFetch(path, init)` sends the request with current access token. If response is `401` AND `path` is **not** in `NO_REFRESH_PATHS = {"/api/auth/login","/api/auth/register","/api/auth/refresh","/api/auth/logout"}`, it treats 401 as an expired access token and calls `refreshAccessToken()` to get a new token, then retries the original request once with the new token. This is the "works everywhere" behavior: any data/API call that fails with 401 due to token expiry is transparently retried after a refresh (no user action needed).
- **Race/retry**: if refresh returns code `refresh_retry` (race condition), `performRefresh` retries once before giving up.
- **Not auto-refreshed on these paths**: the NO_REFRESH_PATHS are excluded to avoid refresh loops and because 401 there is the logical/auth result (e.g. bad credentials on login, or already logged-out on logout).

Also note: the refresh call itself includes credentials (cookie) and is never retried via the same 401->refresh path (it's in NO_REFRESH_PATHS).

## How refresh affects sessions/connections
- **Token rotation is global**: the httpOnly cookie is shared across all tabs/windows of the same origin. When any tab successfully refreshes, the cookie is replaced with the new rotated token; other tabs that later present the old (now consumed) token will hit `reused`/`invalid` semantics depending on timing (rotation+reuse detection). This is why parallel requests can produce `race` -> retry is handled.
- **Single-flight prevents stampedes**: `refreshAccessToken()` stores an `inFlight` promise. If multiple requests get 401 at the same time, all await the same refresh call. This avoids N concurrent POSTs to `/api/auth/refresh` and reduces race conditions. When finished, `inFlight` is cleared.
- **Session state consistency**: after successful refresh, `performRefresh` sets `setAuthSnapshot({ accessToken: payload.accessToken, user: payload.user })`. During bootstrap, we also call `/api/auth/me` and overwrite snapshot with DB-backed user (so role changes/deletions are reflected). Access token lives only in memory, so "connection state" is lost on reload and re-established via cookie+refresh.
- **Transient failures**: on network error during refresh, `performRefresh` returns current `getAccessToken()` (does not log user out) to avoid bouncing on a blip; on explicit auth failures it clears snapshot (`setAuthSnapshot(null)`).
- **Guards align with session**: proxy/middleware only checks cookie presence (edge heuristic). Real session validity is enforced by access token on APIs and by refresh rotation. Login/register pages (server) redirect to `/dashboard` if `bb_refresh` exists; API login/register/firebase-session reject if a refresh cookie is already present (return 409) to prevent creating new sessions while one is active.

## End-to-end "connect with session"
1. User logs in (password or Firebase) -> server creates session, sets `bb_refresh` cookie, returns access token+user (memory).
2. Reload page -> access token lost from memory. `bootstrapSession()` calls `refresh()` using cookie -> gets new access token + user, sets snapshot; also confirms via `/api/auth/me`. App is now "connected to session".
3. Any API call: `apiFetch` attaches bearer. If access token expired -> 401 -> auto-refresh (single-flight) -> retry original request with new token. Cookie rotated. Session remains connected.
4. Logout or invalid/reused refresh -> cookie cleared, snapshot cleared. Connection to session ends.
