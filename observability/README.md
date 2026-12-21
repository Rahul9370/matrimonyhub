# MatrimonyHub Observability Assets

This directory contains the Grafana Alloy collector configuration, pre-built Grafana dashboard JSON, and Grafana Unified Alerting templates for MatrimonyHub.

## Layout

- `alloy-config.alloy`: Grafana Alloy pipeline receiving OTLP traces, metrics, and logs on ports `4317` (gRPC) and `4318` (HTTP), scrubbing sensitive attributes (`authorization`, `cookie`, `url.query`, `user.email`, `db.statement`), scraping PostgreSQL metrics via `prometheus.exporter.postgres`, and exporting over OTLP HTTP to Grafana Cloud.
- `dashboards/matrimonyhub-observability.json`: Grafana dashboard (`MatrimonyHub — Development & Application Observability`) organized into 6 sections covering Project Overview, GitHub Development Activity (`Rahul9370` & `Shekapurepramod`), Backend Monitoring, Frontend Monitoring, Database Monitoring, and Security Monitoring.
- `alerts/matrimonyhub-alerts.yaml`: Conservative Grafana Unified Alerting rule definitions for availability, latency, 5xx errors, DB health, repeated exceptions, CI failures, and telemetry ingestion failures.

## Quick Local Start

1. Copy `.env.example` to `.env` and set your Grafana Cloud OTLP credentials (`GRAFANA_CLOUD_OTLP_ENDPOINT`, `GRAFANA_CLOUD_INSTANCE_ID`, `GRAFANA_CLOUD_API_KEY`).
2. Start PostgreSQL and Grafana Alloy:

```bash
docker compose --profile observability up -d
```

3. Run Django with OpenTelemetry enabled:

```bash
OTEL_ENABLED=true \
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 \
OTEL_SERVICE_NAME=matrimonyhub-backend \
python backend/manage.py runserver
```

See `docs/OBSERVABILITY.md`, `docs/GRAFANA_SETUP.md`, `docs/MONITORING_DASHBOARD.md`, and `docs/TELEMETRY_SECURITY.md` for full operational and security guidance.
