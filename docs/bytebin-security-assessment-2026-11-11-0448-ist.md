# ByteBin Local Security Assessment

**Assessment time:** 11 November 2026, 04:48 IST (UTC+05:30)  
**Target:** ByteBin running locally on `localhost`  
**Assessment type:** Limited, non-destructive application security review  
**Overall result:** The assessment identified a high-risk repository service boundary. Remediation has now been implemented in code; deployment configuration and operational verification remain.

## Executive summary

ByteBin has several good security building blocks: the Next.js API checks short-lived bearer access tokens, refresh tokens are kept in an HttpOnly cookie and rotated, and repository viewer queries in the client API check ownership. The service boundary did not consistently enforce those checks.

The repository gateway and file service accept repository operations without authenticating the caller. The caller supplies the owner ID, and the service uses that ID directly. This creates a likely path to read, create, or delete another user's repository if the target ID and repository name are known. A read-only test confirmed that both the gateway and the file service return a successful repository-list response without an access token. The test used a random, nonexistent user ID, so no user data was read.

**Trust assessment:** The original assessment found that repo confidentiality and integrity were not dependable. Gateway and file-service routes now require a shared server-only credential, while user-facing access remains behind the authenticated Next.js ownership checks. This is a scoped manual assessment, not a certification or exhaustive penetration test.

## Scope and safety limits

Original assessment scope:

- The local Next.js app API, API gateway, and file service.
- Static review of authentication/session code, repository endpoints, and email-service authentication.
- Read-only browser requests without an access token to the app repo-list API and repository-list routes on the gateway and file service.

Explicitly excluded from requests and dynamic testing because they may call paid AI providers:

- Tlux/assistant chat, RAG query/chat/index/edit, commit search, AI code push/update, and Git-workspace AI routes.
- Any route that could invoke Groq, Gemini, or another model provider.

No account, repository, blog, connection, or chat data was created, changed, or deleted. No write request, password guessing, destructive test, external host, or AI call was made. Findings about write access are based on source review only.

## Findings

### H-01 — Repository reads did not require authentication (remediated in code)

**Severity: High**  
**Evidence: Runtime check and source review**

The gateway mounts repo-list and repo-by-project-ID routes without authentication, then forwards them to the file service. The file service also mounts those routes without authentication. Its project-ID lookup returns the full stored repo document, including the main and sub-repo file content; its list and commit-search handlers query using the caller-supplied `userId` and include file snapshots.

**Safe runtime evidence:**

- `GET http://localhost:3000/api/repo/list` without a bearer token returned `401 Not authenticated`.
- `GET http://localhost:8008/api/repo/getAllRepos/11111111-1111-4111-8111-111111111111` without a bearer token returned `200` with an empty list for that random ID.
- The same unauthenticated request to `http://localhost:8011/api/repo/getAllRepos/11111111-1111-4111-8111-111111111111` also returned `200` with an empty list.

The checks did not query a real user's ID or retrieve repository contents. The source indicates that changing the path ID to a real owner ID would retrieve that owner's repo list; the project-ID endpoint can return the full file tree for a known project ID.

**Remediation:** Every gateway repo route and every file-service repo route now rejects requests without the shared server-only `REPO_SERVICE_API_KEY`. Next.js sends it only from server-side routes after access-token and ownership checks. The file service binds to loopback by default; deployments using containers must set `HOST=0.0.0.0` and keep the service port private.

**Relevant code:** [repo.routes.js](/Users/tanushpatel/ByteBin/api-gateway/src/features/repo/repo.routes.js), [repoGet.route.js](/Users/tanushpatel/ByteBin/file-service/src/features/repo_management/repoGet/repoGet.route.js), [internal-api-key.js](/Users/tanushpatel/ByteBin/shared/auth/internal-api-key.js).

**Impact:** Anyone who can reach the gateway or file-service port and obtain/guess a user or project ID may be able to read private repo metadata and source files. CORS does not prevent direct HTTP clients from calling these routes.

### H-02 — Repository create/delete trusted an owner ID supplied by the caller (remediated in code)

**Severity: High**  
**Evidence: Source review only; no write request was sent**

The gateway's create and delete handlers forward the request body directly. File-service validation checks only that `userId` is a valid UUID and that the repo name is present. The controllers then use that supplied ID as `ownerId` for MongoDB create/delete operations. There is no authenticated principal or owner check in these routes.

The file service starts with `app.listen(port)` and no host restriction, so it normally listens on all interfaces. Whether an outside attacker can reach that port depends on the host firewall and deployment network, but the same unauthenticated behavior was directly reachable through local port `8011` during this assessment.

**Impact:** A caller able to reach these endpoints may create repo records under another user ID or delete that user's main repo/sub-repo when they know the ID and name. This could damage both data integrity and availability.

**Remediation:** Create/delete now sit behind the same server-only credential. Their Next.js callers first resolve the signed-in user and pass that verified user ID to the data service. The key is compared in constant time and is never sent to a browser.

**Relevant code:** [repo.routes.js](/Users/tanushpatel/ByteBin/api-gateway/src/features/repo/repo.routes.js), [repoCreate.route.js](/Users/tanushpatel/ByteBin/file-service/src/features/repo_management/repoCreate/repoCreate.route.js), [repoDelete.route.js](/Users/tanushpatel/ByteBin/file-service/src/features/repo_management/repoDelete/repoDelete.route.js).

### M-01 — Authenticated users could read drafts and unpublished blogs (removed)

**Severity: Medium, assuming drafts/unpublished posts are intended to be private**  
**Evidence: Source review only; no blog records were requested**

The blog service and its gateway endpoints have been removed at the owner's request. This route is no longer available in the application.

### M-02 — IP rate limits trusted the first `X-Forwarded-For` value (remediated in code)

**Severity: Medium, deployment-dependent**  
**Evidence: Source review only**

The login, registration, and refresh limits use the first `X-Forwarded-For` address directly. If the app is reachable without a trusted proxy that removes/replaces client-supplied forwarding headers, callers can rotate that value to evade IP-based limits. Email-based limits still provide a separate guard for login and registration, so this finding does not by itself bypass every limit.

**Remediation:** Gateway uses Express `req.ip` with `trust proxy` disabled by default. The Next.js limiter ignores forwarded headers unless `TRUSTED_PROXY_HOPS` is explicitly configured and selects an IP from the trusted chain. Configure the exact hop count only when deployment topology is known.

**Relevant code:** [rate-limit.ts](/Users/tanushpatel/ByteBin/client/src/server/auth/rate-limit.ts:118).

## Positive controls observed

- The Next.js repo-list API rejected a request without an access bearer token.
- The client repo viewer checks the signed-in user against the project before returning a cached or database-backed file tree.
- Passwords are hashed with bcrypt; access tokens are short-lived; refresh tokens use an HttpOnly, SameSite=Lax cookie and rotate on refresh.
- The email service requires a shared internal key and validates it with a timing-safe comparison.
- Connection and repo-access routes resolve the caller from the access token and scope queries to that user.

The code changes add a shared-key gate for direct gateway/file-service callers. The local `.env` files need the same randomly generated key, and services need a restart before these changes take effect.

## Architecture and readiness judgment

ByteBin's split between Next.js, an API gateway, focused services, PostgreSQL/MongoDB, and Kafka is a reasonable foundation for a growing product. Session handling and user-scoped checks are strongest at the Next.js boundary. A shared service key now protects the repo service boundary; deployments must keep it private and use matching values across the three services.

**Original security readiness for private repositories: 3/10.** The code remediation addresses the two high findings, but has not been runtime-verified after the changes. Keep the file-service port private and configure the shared key before restarting the services.

## Recommended remediation order

1. Configure the same strong `REPO_SERVICE_API_KEY` in client, gateway, and file-service environments; restart all three.
2. Keep file-service private and set `HOST=0.0.0.0` only when a container needs to reach it over a private network.
3. Set `TRUSTED_PROXY_HOPS` to the actual trusted proxy count in production; leave it at zero locally.
4. Require the shared Redis rate-limit store in production and validate the deployment's IP behavior.
5. Add regression coverage for missing/wrong internal keys, authenticated repo operations, and direct file-service access.

## Limits of this assessment

This was a time-bounded manual review of selected local routes plus three read-only HTTP checks. No automated scanner, authenticated cross-account test, write exploit, load test, dependency audit, cloud configuration review, or model-provider endpoint test was performed. AI-related routes and provider integrations remain **unassessed by design**. Re-run the assessment after remediation, including controlled tests with two test accounts and disposable repos.
