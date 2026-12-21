# MatrimonyHub Monitoring Dashboard Guide (`docs/MONITORING_DASHBOARD.md`)

- **Dashboard Title:** `MatrimonyHub — Development & Application Observability`
- **Dashboard UID:** `matrimonyhub-observability`
- **Source File:** `observability/dashboards/matrimonyhub-observability.json`
- **Live Grafana Cloud Instance Status:** Pending (`grafana-cloud-mcp` OAuth connection and Grafana Cloud OTLP credentials not yet provisioned in this environment; import the dashboard JSON once connected).
- **Template Filters:** `$environment` (`deployment_environment`) and `$service` (`service_name`)
- **Default Time Range:** `now-24h` to `now` (configurable via Grafana timepicker; 30s auto-refresh)

## Dashboard Sections & Panels

### SECTION 1 — Project Overview
1. **Application Health** (`matrimonyhub_db_health_checks_total{status="ok"}`)
2. **Backend Availability %** (`1 - 5xx / total`)
3. **Frontend & CI Build Status** (`grafana-github-datasource` Workflows query on `Rahul9370/matrimonyhub`)
4. **Total API Requests**
5. **Error Percentage (5xx)**
6. **Overall API Response Latency (p95, ms)**

### SECTION 2 — GitHub Development Activity (`Rahul9370` & `Shekapurepramod`)
1. **Commits by Developer (`develop` & `main`)** — bar chart grouped by `author_login`
2. **Recent Commits (`develop`)** — table showing commit author, timestamp, and message
3. **Open Pull Requests** — includes Dependabot security PRs and active feature PRs
4. **Merged Pull Requests & Review Activity**
5. **GitHub Actions Success Rate & Runs**
6. **Failed Workflow Runs** — filtered to `conclusion == "failure"`

### SECTION 3 — Backend Monitoring (Django & DRF)
1. **Django Request Rate** (`reqps` grouped by `http_method`, `http_route`)
2. **HTTP 4xx & 5xx Responses** (`http_route`, `http_status_code`)
3. **API Latency (`p50` / `p95` / `p99`)**
4. **Django Application Errors** (Loki query over redacted logs)
5. **Domain Activity & Application Exceptions** (auth events, search endpoints, interest actions, exception types)

### SECTION 4 — Frontend Monitoring (React + Vite)
1. **Frontend JavaScript & Route Errors** (`js_error`, `unhandled_rejection`, `route_error`)
2. **Frontend Failed API Calls** (`api_error` grouped by sanitized `frontend_route` and `http_status_code`)
3. **Frontend Page Performance** (`p50` / `p95` browser load latency in ms)

### SECTION 5 — Database Monitoring (PostgreSQL & ORM)
1. **PostgreSQL Connectivity & Availability** (`pg_up`)
2. **PostgreSQL Connections** (`pg_stat_activity_count` by state)
3. **Database Query / Health Latency** (`matrimonyhub_db_health_check_duration_milliseconds_bucket` p95)
4. **Database Errors** (`matrimonyhub_db_health_checks_total{status="unavailable"}`)

### SECTION 6 — Security Monitoring (Aggregated, Zero PII)
1. **Failed Authentication Attempts** (`login_failed`, `refresh_failed`)
2. **Authorization Failures & Invalid Uploads** (`authz_denied`, `invalid_upload`, `messaging_forbidden`)
3. **Suspicious Activity & Security Errors** (HTTP `429` throttles & unhandled exception spikes)

## Local OTLP Pipeline Verification Results

Verified automatically in `tests/unit/test_observability.py::test_live_otlp_pipeline_exports_traces_metrics_and_redacted_logs`:
- Django booted with `OTEL_ENABLED=true` pointing to a live local OTLP HTTP/protobuf collector on `/v1/traces`, `/v1/metrics`, and `/v1/logs`.
- Real synthetic API requests (`/api/v1/health/`, failed `/api/v1/auth/login/`, `/api/v1/telemetry/frontend/`) and a controlled exception (`SyntheticProbeError`) were executed and flushed.
- Decoded OTLP protobuf batches confirmed delivery of spans, metrics (`matrimonyhub.http.requests`, `matrimonyhub.db.health_checks`, `matrimonyhub.auth.events`, `matrimonyhub.frontend.errors`, `matrimonyhub.app.exceptions`), and redacted log records.
