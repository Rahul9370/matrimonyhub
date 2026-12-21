# Telemetry Security & Privacy Controls (`docs/TELEMETRY_SECURITY.md`)

MatrimonyHub processes sensitive matrimonial profiles, private photographs, identity documents, and private messages. Telemetry MUST NEVER capture or export PII, credentials, or user content.

## 1. Prohibited Data in Telemetry

Never log, trace, tag as metric attributes, or forward in frontend beacons:
- Passwords, OTPs, JWT access/refresh tokens, cookies (`mh_refresh_token`), or API keys.
- User email addresses, mobile numbers, residential addresses, or date-of-birth values.
- Private photograph binary data or private photo pre-signed/auth URLs.
- Private chat message text or admin moderation notes.
- Grafana Cloud API keys in React source files or `VITE_*` build-time variables.

## 2. Multi-Layer Enforcement Controls

### Layer 1 — Frontend Proxy & Sanitization (`frontend/src/services/telemetry.ts`)
- React never talks directly to Grafana Cloud and embeds **zero** telemetry secrets.
- `sanitizeTelemetryRoute()` strips query parameters (`?...`) and replaces numeric/UUID segments with `{id}` / `{uuid}`.
- `sanitizeMessage()` redacts `Bearer ...`, `token=...`, `password=...`, email addresses, and long numeric phone/ID sequences before sending `POST /api/v1/telemetry/frontend/`.

### Layer 2 — Django Ingestion Endpoint (`backend/observability/views.py`, `serializers.py`)
- `FrontendTelemetryView` enforces `FrontendTelemetrySerializer` strict choices (`js_error`, `unhandled_rejection`, `route_error`, `api_error`, `page_load`), numeric bounds (`duration_ms` `0..120000`, `status_code` `100..599`), length caps (`message <= 300`), and `ScopedRateThrottle` (`120/minute`).
- `validate_route` and `validate_message` re-run `sanitize_route_path` and `redact_sensitive_text` server-side regardless of client input.

### Layer 3 — Django Logging Redaction (`backend/observability/redaction.py`, `otel.py`)
- `SensitiveDataLogFilter` is attached to both Django's console handler (`config/settings.py`) and the OpenTelemetry `LoggingHandler` (`observability/otel.py`).
- All OpenTelemetry `opentelemetry.*` internal logger warnings are skipped by `_OtelSafeFilter` to prevent recursive log export loops.
- `ObservabilityMiddleware` records only method, normalized route pattern, status class/code, and duration — never request headers, bodies, cookies, or user identifiers.

### Layer 4 — Grafana Alloy Edge Scrubbing (`observability/alloy-config.alloy`)
- `otelcol.processor.attributes "redact_pii"` explicitly deletes `http.request.header.authorization`, `http.request.header.cookie`, `http.response.header.set_cookie`, `url.query`, `user.email`, and `db.statement` across traces, metrics, and logs before egress to Grafana Cloud.

## 3. Repository & Grafana Access Control

- `.gitignore` excludes `.env`, `.env.*` (except `.env.example`), `private_media/`, and temporary logs.
- `observability/dashboards/matrimonyhub-observability.json` and `observability/alerts/matrimonyhub-alerts.yaml` use datasource placeholders and contain zero tokens, passwords, or personal contact addresses.
- Grafana Cloud dashboard editing and alerting modifications must be restricted to Grafana Admin / Editor roles; developers viewing metrics should receive Viewer permissions only.
