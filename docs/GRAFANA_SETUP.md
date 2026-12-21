# Grafana Cloud, Alloy, and GitHub Setup (`docs/GRAFANA_SETUP.md`)

## 1. Required Environment Variables

Add these variables to your local untracked `.env` file or secret manager (safe placeholders are defined in `.env.example`):

| Variable | Description | Default / Example |
| --- | --- | --- |
| `OTEL_ENABLED` | Explicitly enable/disable Python OpenTelemetry SDK | `false` (set `true` with Alloy) |
| `OTEL_SERVICE_NAME` | Logical service name resource attribute | `matrimonyhub-backend` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Local Grafana Alloy OTLP HTTP receiver URL | `http://127.0.0.1:4318` |
| `OTEL_DEPLOYMENT_ENVIRONMENT` | Target environment label (`development`, `staging`, `production`) | `development` |
| `OTEL_RESOURCE_ATTRIBUTES` | Comma-separated OTel resource key-value pairs | `service.namespace=matrimonyhub,deployment.environment=development` |
| `GRAFANA_CLOUD_OTLP_ENDPOINT` | Grafana Cloud OTLP Gateway URL | `https://otlp-gateway-prod-region.grafana.net/otlp` |
| `GRAFANA_CLOUD_INSTANCE_ID` | Grafana Cloud stack / instance numeric ID | *(from Grafana Cloud Portal)* |
| `GRAFANA_CLOUD_API_KEY` | Grafana Cloud Access Policy token with OTLP metrics/logs/traces write scope | *(from Grafana Cloud Portal — never commit)* |

## 2. Grafana Data Sources Required

The pre-built dashboard (`observability/dashboards/matrimonyhub-observability.json`) binds dynamically via Grafana `__inputs` to four data sources:

1. **`Prometheus / Mimir` (`prometheus`)**: Receives OTLP metrics forwarded by Grafana Alloy (`otelcol.exporter.otlphttp.grafana_cloud`) plus PostgreSQL metrics from `prometheus.exporter.postgres`.
2. **`Loki` (`loki`)**: Receives sanitized Django application and frontend telemetry logs.
3. **`Tempo` (`tempo`)**: Receives distributed OpenTelemetry traces (Django + SQLite/PostgreSQL spans).
4. **`GitHub` (`grafana-github-datasource`)**: Queries `Rahul9370/matrimonyhub` commits, pull requests, and GitHub Actions workflow runs.

## 3. GitHub Data Source Permissions (Least Privilege)

When configuring `grafana-github-datasource` in Grafana Cloud:

- Repository target: `Rahul9370/matrimonyhub`
- Token type: Fine-grained Personal Access Token (or GitHub App read-only installation)
- Required scopes ONLY:
  - `Metadata: Read-only`
  - `Contents: Read-only`
  - `Pull requests: Read-only`
  - `Actions: Read-only`
- Store the token only in Grafana Cloud's encrypted datasource secret field (never in Git, `.env.example`, or dashboard JSON).

## 4. Importing the Dashboard & Alerts

### Option A: Automated provisioning after connecting `grafana-cloud-mcp`
1. Connect the `grafana-cloud-mcp` plugin (`https://mcp.grafana.com/mcp`) in Antigravity Plugins settings and start a new conversation.
2. Verify connected datasources using Grafana MCP read-only tools.
3. Import `observability/dashboards/matrimonyhub-observability.json` and substitute your real Prometheus datasource UID into `observability/alerts/matrimonyhub-alerts.yaml`.

### Option B: Manual import via Grafana Cloud UI
1. Navigate to **Dashboards -> New -> Import -> Upload dashboard JSON file**.
2. Upload `observability/dashboards/matrimonyhub-observability.json`.
3. Map `${DS_PROMETHEUS}`, `${DS_LOKI}`, `${DS_TEMPO}`, and `${DS_GITHUB}` to your provisioned Grafana Cloud data sources.

## 5. Alert Rules & Threshold Rationale

Alert definitions live in `observability/alerts/matrimonyhub-alerts.yaml`:

| Alert | Threshold & Window | Rationale |
| --- | --- | --- |
| `Backend Unavailable` | `< 1` request metric in `5m`, `for: 3m` | Detects crashed/unreachable Django API without single-scrape flakiness |
| `High HTTP 5xx Error Rate` | `> 5%` (`clamp_min(..., 0.1)`), `for: 5m` | Prevents low-traffic 1-request spikes from paging |
| `High API Latency` | `p95 > 1500ms`, `for: 5m` | Identifies sustained slow queries or matchmaking degradation |
| `Database Unavailable` | `min(pg_up) < 1`, `for: 2m` | Immediate alert when PostgreSQL goes offline |
| `Repeated Application Exceptions` | `>= 10` exceptions in `10m`, `for: 5m` | Catches sustained regressions after deployment |
| `Telemetry Ingestion Failure` | Alloy failed points/spans `> 0`, `for: 10m` | Catches expired Grafana Cloud tokens or network egress blocks |

> **Contact Point Setup:** No notification email or webhook is hardcoded in `matrimonyhub-alerts.yaml`. Bind an authorized Grafana Cloud Notification Contact Point (Slack, PagerDuty, or ops email) inside Grafana Alerting before enabling notifications.
