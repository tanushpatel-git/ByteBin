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
- **Email:** Resend is optional. Without its key, email delivery is unavailable; the rest of ByteBin can still run.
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
| `EMAIL_FROM` | Verified Resend sender | Welcome email sender; optional with email delivery |
| `RESEND_API_KEY` | Resend | Welcome email delivery; optional |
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

Also set `LOCAL_FRONTEND_URL` to the Vercel production URL for the gateway's CORS policy. `NEXT_PUBLIC_API_URL` should be the same public URL for generated sitemap links. `BACKEND_URL`, `EMAIL_SERVICE_URL`, `LLMS_SERVICE_URL`, and `FILE_SERVICE_URL` are created by the service bindings and must not be manually copied from Preview into Production.

Generate new values for `JWT_SECRET`, `REPO_SERVICE_API_KEY`, and `EMAIL_SERVICE_API_KEY`; do not reuse credentials that were previously exposed. Do not paste secret values into chat.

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
