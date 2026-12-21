# MatrimonyHub Observability Architecture (`docs/OBSERVABILITY.md`)

MatrimonyHub separates **GitHub development activity monitoring** (via the official Grafana GitHub data source) from **application telemetry ingestion** (OpenTelemetry -> Grafana Alloy -> Grafana Cloud OTLP).

## 1. End-to-End Architecture

```text
React + Vite Frontend (browser)
   └─ src/services/telemetry.ts (error, unhandledrejection, route_error, api_error, page_load)
        │  POST /api/v1/telemetry/frontend/ (no Grafana keys in browser)
        ▼
Django + DRF Backend
   ├─ ObservabilityMiddleware (request rate, latency histograms, 401/403/5xx counters)
   ├─ OpenTelemetry Python SDK (DjangoInstrumentor, LoggingInstrumentor, PsycopgInstrumentor, SQLite3Instrumentor)
   ├─ SensitiveDataLogFilter (redacts Bearer tokens, passwords, cookies, emails, phone numbers)
   └─ OTLP HTTP Exporter (/v1/traces, /v1/metrics, /v1/logs)
        │
        ▼
Grafana Alloy (observability/alloy-config.alloy, Docker profile "observability")
   ├─ otelcol.receiver.otlp (0.0.0.0:4317 gRPC, 0.0.0.0:4318 HTTP)
   ├─ otelcol.processor.attributes "redact_pii" (strips authorization, cookie, url.query, user.email, db.statement)
   ├─ prometheus.exporter.postgres "matrimonyhub_db" (pg_up, connection states, DB latency)
   └─ otelcol.exporter.otlphttp "grafana_cloud" (Basic Auth -> GRAFANA_CLOUD_OTLP_ENDPOINT)
        │
        ├──► Grafana Cloud Mimir / Prometheus (Metrics)
        ├──► Grafana Cloud Loki (Redacted Logs)
        └──► Grafana Cloud Tempo (Distributed Traces)

GitHub Repository (Rahul9370/matrimonyhub)
   └─ grafana-github-datasource (read-only) ──► Grafana Dashboard (Rahul9370 vs Shekapurepramod commits, PRs, Actions)
```

## 2. Exported Application Telemetry

### Metrics (`backend/observability/metrics.py`)

| Metric Name | Instrument Type | Purpose |
| --- | --- | --- |
| `matrimonyhub.http.requests` | Counter | Total HTTP API requests by `http.method`, `http.route`, `http.status_code`, `http.status_class` |
| `matrimonyhub.http.request.duration` | Histogram (ms) | API latency distribution per route |
| `matrimonyhub.app.exceptions` | Counter | Exceptions captured by DRF custom exception handler or middleware |
| `matrimonyhub.auth.events` | Counter | Registration, login success/failure, refresh failure, logout counters |
| `matrimonyhub.profile.events` | Counter | Profile publish, update, photo upload, invalid upload counters |
| `matrimonyhub.search.requests` | Counter | Matchmaking recommendation and search volume |
| `matrimonyhub.interest.events` | Counter | Interest sent/accept/reject/cancel, block, and report counts |
| `matrimonyhub.messaging.events` | Counter | Message sent and permission denial (`forbidden`) counts |
| `matrimonyhub.security.events` | Counter | `authz_denied` and `invalid_upload` events |
| `matrimonyhub.db.health_checks` | Counter | `/api/v1/health/` status (`ok` / `unavailable`) |
| `matrimonyhub.db.health_check.duration` | Histogram (ms) | Database connectivity query latency |
| `matrimonyhub.frontend.errors` | Counter | Sanitized browser `js_error`, `unhandled_rejection`, `route_error`, `api_error` |
| `matrimonyhub.frontend.page.duration` | Histogram (ms) | Navigation timing `load` duration per normalized route |

## 3. Enabling Instrumentation Locally

OpenTelemetry stays disabled during unit/E2E test runs unless `OTEL_ENABLED=true` or `OTEL_EXPORTER_OTLP_ENDPOINT` is explicitly set.

```bash
docker compose --profile observability up -d db alloy
OTEL_ENABLED=true \
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 \
OTEL_SERVICE_NAME=matrimonyhub-backend \
OTEL_DEPLOYMENT_ENVIRONMENT=development \
python backend/manage.py runserver
```

## 4. Antigravity Execution Telemetry Limitation

Private Antigravity AI model-execution telemetry is not exported to external monitoring systems through any supported integration. All collaborative development metrics in Grafana come authoritatively from GitHub (`Rahul9370/matrimonyhub`), differentiating commits and pull requests authored by `Rahul9370` and `Shekapurepramod`.
