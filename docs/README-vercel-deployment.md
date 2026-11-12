# ByteBin on Vercel

This README describes the Vercel deployment wiring added for ByteBin. It keeps the current service boundaries and uses one Vercel deployment for the Next.js client, the Express APIs, and the Kafka history worker.

## What changed

- Added the root `vercel.json` Services configuration. Vercel builds the client, API gateway, file service, LLM service, and email service as separately routed services in one deployment.
- Added service bindings so the client reaches the API gateway and email service privately, and the gateway reaches the file and LLM services privately. Only the client receives public traffic.
- Updated Express entry points to export their apps for Vercel while keeping `npm start` behavior for local development.
- Added request-time MongoDB/PostgreSQL initialization for serverless service instances, so a cold instance prepares its database connections before handling a request.
- Added service-local metrics helpers. Vercel captures process logs from stdout, so file logging is disabled there; the local Grafana/Loki stack remains a development setup.
- Added `Dockerfile.chat-worker` and a Vercel Daemon definition for the Kafka history consumer.
- Kept secrets out of Git. All provider credentials and generated application secrets must be entered in Vercel's project environment settings.

## Vercel account and free usage

Vercel Services and Daemons are beta products available on all plans. The Hobby Daemon quota is 5 active CPU-hours and 420 GB-hours of provisioned memory each month. ByteBin's Kafka worker requests 1 GiB, so leaving one instance running continuously would use that memory quota in about 17.5 days. Hobby daemons stop when either quota is reached. Set the worker instance count to `0` when you are not showing Kafka history, and back to `1` for a demo.

The Vercel project must use the **Services** framework setting and be connected to this repository at its root. The Vercel Daemon beta must also be available to the account. If Vercel rejects the `daemons` section during import, enable Daemons for the account or temporarily set `instances.sin1` to `0` and deploy the request services without the consumer.

## External services

Vercel runs ByteBin's application code; it does not host the databases or Kafka broker in this configuration.

- **PostgreSQL:** Neon or another PostgreSQL provider. Use its pooled TLS URI.
- **MongoDB:** MongoDB Atlas URI. Allow the Vercel service egress in the Atlas network settings or use the provider's supported network access option.
- **Kafka:** Aiven for Apache Kafka Free can supply the broker for a small demo. It is limited to 250 KiB/s, five topics, three-day retention, and can shut down after extended inactivity. Copy its TLS broker endpoint and SASL credentials from Aiven.
- **Email:** SMTP is optional. Configure SMTP credentials from an email provider to send welcome messages to users.
- **AI/GitHub/ImageKit/Firebase:** Optional feature integrations; configure their keys only if enabling those features.

Free provider resources have usage caps and availability limits. This setup is for a personal showcase and is not an uptime guarantee.

## Required Vercel environment variables

Add these as encrypted Vercel environment variables for **Production** and **Preview** only when preview deployments need real data. Do not add them to `.env.example`, `vercel.json`, or GitHub.

| Key | Value source | Purpose |
|---|---|---|
| `DATABASE_URL` | PostgreSQL provider | Accounts, projects, and saved chat history |
| `MONGODB_URI` | MongoDB Atlas | Repository content |
| `JWT_SECRET` | Generate a new random secret | Shared access-token signing key |
| `REPO_SERVICE_API_KEY` | Generate a new random secret | Internal repository-service authentication |
| `EMAIL_SERVICE_API_KEY` | Generate a new random secret | Internal email-service authentication |
| `EMAIL_FROM` | Sender address accepted by SMTP provider | Welcome email sender; optional |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | SMTP provider settings | Welcome email delivery; optional |
| `KAFKA_BROKERS` | Aiven service overview | Comma-separated Kafka brokers |
| `KAFKA_SSL` | Set to `true` | Require TLS for Kafka |
| `KAFKA_SASL_MECHANISM` | Aiven credentials page | Usually `scram-sha-256`; use the mechanism Aiven shows |
| `KAFKA_USERNAME` | Aiven service user | Kafka authentication |
| `KAFKA_PASSWORD` | Aiven service user password | Kafka authentication |
| `GROQ_API_KEY` | Groq | AI chat and code operations |
| `GEMINI_API_KEY` | Google AI Studio | Embeddings and supported AI operations |
| `APP_URL` | Vercel production URL | Links in email templates |
| `TRUSTED_PROXY_HOPS` | Set to `1` | Read the client IP forwarded by Vercel for rate limits |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase project | Optional Firebase sign-in |
| `GITHUB_APP_ID`, `GITHUB_APP_NAME`, `GITHUB_APP_PRIVATE_KEY` | GitHub App settings | Optional GitHub repository integration |
| `IMAGEKIT_URL_ENDPOINT`, `IMAGEKIT_PRIVATE_KEY` | ImageKit | Optional avatar/image uploads |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash | Optional shared rate-limit and cache storage |

Also set `LOCAL_FRONTEND_URL` to the Vercel production URL for the gateway's CORS policy. Set `NEXT_PUBLIC_SITE_URL` to the canonical public site origin (for example, `https://bytebin-psi.vercel.app`); it controls canonical metadata and the sitemap. `NEXT_PUBLIC_API_URL` remains the public API/app URL used elsewhere by the frontend. `BACKEND_URL`, `EMAIL_SERVICE_URL`, `LLMS_SERVICE_URL`, and `FILE_SERVICE_URL` are created by the service bindings and must not be manually copied from Preview into Production.

Generate new values for `JWT_SECRET`, `REPO_SERVICE_API_KEY`, and `EMAIL_SERVICE_API_KEY`; do not reuse credentials that were previously exposed. Do not paste secret values into chat.

## Full environment-variable inventory

This section covers the variables used by the six application processes, including optional integrations and their service owners. A variable may be omitted when its feature is disabled; do not add empty values or the localhost examples from `.env.example` to Production.

| Service | Variables | Notes |
|---|---|---|
| `web` (Next.js client) | `DATABASE_URL`, `JWT_SECRET`, `REPO_SERVICE_API_KEY`, `METRICS_BEARER_TOKEN`, `TRUSTED_PROXY_HOPS`, `KAFKA_BROKERS`, `KAFKA_SSL`, `KAFKA_SASL_MECHANISM`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `GROQ_API_KEY`, `GROQ_MODEL`, `EMAIL_SERVICE_API_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`, `IMAGEKIT_AVATAR_FOLDER`, `GITHUB_APP_NAME`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BACKEND_URL`, and the six `NEXT_PUBLIC_FIREBASE_*` settings | Required core values are described above. Redis, AI, image upload, GitHub, and Firebase settings are optional. `NEXT_PUBLIC_BACKEND_URL` should stay unset when server code can use the private `BACKEND_URL` binding. |
| `gateway` (API gateway) | `LOCAL_FRONTEND_URL`, `LLMS_SERVICE_URL`, `FILE_SERVICE_URL`, `REPO_SERVICE_API_KEY`, `METRICS_BEARER_TOKEN`, `TRUSTED_PROXY_HOPS`, `JSON_BODY_LIMIT`, `RATE_LIMIT_DISABLED`, `RATE_LIMIT_PUSH_IP`, `RATE_LIMIT_PUSH_TOKEN`, `RATE_LIMIT_UPDATE_IP`, `RATE_LIMIT_UPDATE_TOKEN` | `LLMS_SERVICE_URL` and `FILE_SERVICE_URL` are Vercel bindings. The other rate-limit values have safe code defaults; leave them unset unless intentionally changing limits. |
| `files` (file service) | `MONGODB_URI`, `API_GATEWAY_URL`, `REPO_SERVICE_API_KEY`, `METRICS_BEARER_TOKEN` | `API_GATEWAY_URL` is only used for CORS and is not a service binding value in the current config; it can be set to the deployed public gateway origin if cross-origin browser calls are needed. |
| `llms` (LLM service) | `MONGODB_URI`, `DATABASE_URL`, `JWT_SECRET`, `LOCAL_FRONTEND_URL`, `JSON_BODY_LIMIT`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `GROQ_CHAT_MODEL`, `MISTRAL_API_KEY`, `MISTRAL_CHAT_MODEL`, `MISTRAL_EMBED_MODEL`, `COMMIT_SEARCH_MODE`, `COMMIT_BM25_K1`, `COMMIT_BM25_B`, `COMMIT_BM25_RANK_LIMIT`, `COMMIT_NEWEST_CANDIDATES`, `COMMIT_RETRIEVAL_LIMIT`, `COMMIT_RRF_K`, `COMMIT_BM25_WEIGHT`, `COMMIT_VECTOR_WEIGHT`, `COMMIT_EMBED_BATCH_SIZE`, `COMMIT_EMBED_PRICE_PER_MTOK`, `GROQ_INPUT_PRICE_PER_MTOK`, `GROQ_OUTPUT_PRICE_PER_MTOK`, `METRICS_BEARER_TOKEN` | Model provider keys are needed only for the provider-backed feature. Retrieval and cost parameters have defaults in `.env.example`; optional overrides can be added as Vercel Config values. |
| `email` (email service) | `EMAIL_SERVICE_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `APP_URL`, `METRICS_BEARER_TOKEN` | Email delivery is optional. The API key must match the one used by `web`. |
| `chat-worker` (Kafka daemon) | `DATABASE_URL`, `KAFKA_BROKERS`, `KAFKA_SSL`, `KAFKA_SASL_MECHANISM`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `METRICS_BEARER_TOKEN`, `METRICS_PORT` | Database and Kafka values must match the producer and broker configuration. `METRICS_PORT` defaults to `8013`. |

### Values generated by Vercel or available only at runtime

- The Vercel service bindings in `vercel.json` generate `BACKEND_URL` for `web`, `EMAIL_SERVICE_URL` for `web`, and `LLMS_SERVICE_URL` / `FILE_SERVICE_URL` for `gateway`. Keep those binding values out of the manual environment-variable list.
- Vercel supplies `PORT` and `VERCEL`; `NODE_ENV` and `NEXT_RUNTIME` are platform/runtime values. Do not add them manually.
- `HOST`, `METRICS_PORT`, and `PORT` in `.env.example` are for local process setup. `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`, `LOG_DIR`, and `LOG_TO_FILE` belong to the local Docker monitoring stack, not this Vercel deployment.
- `BLOG_SERVICE_URL` is a retired route setting and is not needed for deployment.

### Current Vercel setup status

The initial Production configuration contains `APP_URL`, `NEXT_PUBLIC_API_URL`, `LOCAL_FRONTEND_URL`, `TRUSTED_PROXY_HOPS`, `KAFKA_SSL`, and `KAFKA_SASL_MECHANISM`. The remaining secret values are not populated until they have been freshly rotated or newly issued. The Vercel dashboard may also require a new Production deployment after environment changes; verify its status in **Deployments**.

## Deploy steps

1. Create the Neon database, MongoDB Atlas database, and Aiven free Kafka service. Copy their production credentials into a password manager.
2. In Vercel, select **New Project**, import `tanushpatel-git/ByteBin`, and set the project root to the repository root (not `client/`).
3. Set the framework to **Services**. Vercel reads each service root and the Kafka Daemon from the root `vercel.json`.
4. Add the environment variables listed above. Keep all secrets encrypted and private to Production unless you explicitly need Preview to use real data.
5. Review Vercel's deployment summary and free-tier quota. Deploy the project.
6. Check `/api/health` on the public deployment, then check Vercel logs for `gateway`, `files`, `llms`, `email`, and `chat-worker`.
7. In Daemons, use one `sin1` instance while demonstrating Kafka history. Set it to zero when the demo is not in use. Aiven may also require powering its Kafka service back on after a long idle period.

## Known limits

- The Kafka history flow uses a real Kafka producer and the `chat-worker` consumer. If the worker or Aiven Kafka is stopped, saved chat events wait in Kafka and are not written to PostgreSQL until both are available again.
- Aiven Free retains events for up to three days. Do not treat it as an archival queue.
- Vercel Daemons are billed by quota rather than running only while the website has HTTP traffic. The worker must be manually scaled to zero during idle periods to conserve the Hobby quota.
- Local file-system uploads are temporary on Vercel. Keep repository data in MongoDB and user image uploads in the configured ImageKit account.
- Grafana, Prometheus, Loki, and Alloy remain local-only in `docker-compose.yml`; Vercel's function and service logs are available in its dashboard.
- Vercel Hobby is intended for personal, non-commercial projects and its limits and product availability can change.
