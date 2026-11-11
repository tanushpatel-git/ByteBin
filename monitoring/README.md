# ByteBin monitoring and logging

This local stack adds Prometheus metrics, Loki logs, and a pre-provisioned Grafana workspace for the
Next.js client, the four Express services, the Kafka chat-history worker, and the Kafka broker. All of
it runs from `docker-compose.yml` under the `observability` profile, and `npm run dev` starts it
automatically after Kafka.

Metrics and logs are aggregate operational data. Request bodies, account IDs, repository IDs, and raw
URL paths are never emitted as labels; HTTP metrics use the Express route template instead.

## Start it

1. Copy `METRICS_BEARER_TOKEN`, `GRAFANA_ADMIN_USER`, and `GRAFANA_ADMIN_PASSWORD` from the root
   `.env.example` into root `.env`. Set the same `METRICS_BEARER_TOKEN` in every service's `.env`
   (client, api-gateway, llms-service, file-service, chat-worker, email-service).
2. Run `npm run dev`. It starts Kafka, then the observability profile, then every app.
   To manage monitoring separately: `npm run monitoring` / `npm run monitoring:down`.
3. Open Grafana at <http://localhost:3001> (default `admin`; set a real password in root `.env`).
   Prometheus: <http://localhost:9090>. Loki: <http://localhost:3100>.

## Dashboards

- **ByteBin · System Overview** — services reporting, request rate, 5xx ratio, p95/p99 latency,
  responses by status class, 4xx/5xx by service, memory, CPU, event-loop lag, Kafka brokers and
  consumer lag, chat-worker throughput, database readiness, and a live log tail.
- **ByteBin · Logs** — log volume by service and level, errors/warnings by service, an error count for
  the selected range, and live log streams filtered by service and level.

Both dashboards are provisioned from `monitoring/grafana/dashboards` and reload on Grafana restart.

## Metrics

Each Express service exposes `/metrics`, `/healthz`, and `/readyz`. The chat worker exposes the same on
port `8013` (`METRICS_PORT` can change it). The Next.js client exposes metrics at `/api/metrics` and
keeps `/api/health` unchanged. All endpoints require `Authorization: Bearer $METRICS_BEARER_TOKEN`
when the token is set.

Prometheus scrapes every app through `host.docker.internal` (the apps run on the host, not in Docker).
Recording rules in `monitoring/prometheus/rules.yml` pre-aggregate the request, latency, runtime, and
Kafka series used by the dashboards. Prometheus runs with `--web.enable-lifecycle`, so rule-file
changes apply with `curl -X POST http://localhost:9090/-/reload`; scrape-config changes need a
container restart because the bearer token is substituted at startup.

## Logs

`monitoring/node/logger.js` mirrors each Node service's `console.*` output into newline-delimited JSON
at `logs/<service>.log` (fields: `ts`, `level`, `service`, `msg`). The Next.js client does the same from
`client/src/instrumentation.ts`. Grafana Alloy (`monitoring/alloy/config.alloy`) tails `./logs`, lifts
`level` and `service` into Loki labels, and pushes to Loki. Loki keeps 7 days of logs.

The `logs/` directory is created automatically and its contents are gitignored. Set `LOG_DIR` to write
elsewhere, or `LOG_TO_FILE=false` to disable file logging.

## Network and database notes

Prometheus, Grafana, Loki, and Alloy bind to localhost. Metrics endpoints are open only when
`METRICS_BEARER_TOKEN` is unset; set the same random token in root `.env` and each app `.env` to
protect them. Change the Grafana admin password before sharing or deploying this stack.

The dashboards show whether MongoDB connections are established and whether the LLM service and chat
worker initialized their PostgreSQL schemas. They do not expose database internals such as pool
saturation, locks, cache hit ratio, or replica health; those require database exporters and
deployment-specific read-only credentials. The repository uses different PostgreSQL connections in
different environments, so exporter credentials are intentionally not guessed or embedded here.
