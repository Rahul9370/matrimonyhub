import logging
import os
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest
from opentelemetry.proto.collector.logs.v1.logs_service_pb2 import ExportLogsServiceRequest
from opentelemetry.proto.collector.metrics.v1.metrics_service_pb2 import (
    ExportMetricsServiceRequest,
)
from opentelemetry.proto.collector.trace.v1.trace_service_pb2 import (
    ExportTraceServiceRequest,
)
from rest_framework.test import APIClient

from observability.redaction import (
    SensitiveDataLogFilter,
    redact_sensitive_text,
    sanitize_route_path,
)


def test_sanitize_route_path_removes_ids_and_query_params():
    assert (
        sanitize_route_path(
            "/api/v1/profiles/123e4567-e89b-12d3-a456-426614174000/photos/99/?token=secret"
        )
        == "/api/v1/profiles/{uuid}/photos/{id}/"
    )
    assert sanitize_route_path("") == "/"


def test_redact_sensitive_text_masks_tokens_passwords_emails_and_phones():
    raw = (
        "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc.xyz "
        "password=SuperSecret99 email=ananya@example.com phone=+919876543210 "
        "cookie=mh_refresh_token=refresh123"
    )
    cleaned = redact_sensitive_text(raw)
    assert "SuperSecret99" not in cleaned
    assert "eyJhbGciOiJIUzI1NiJ9" not in cleaned
    assert "ananya@example.com" not in cleaned
    assert "9876543210" not in cleaned
    assert "refresh123" not in cleaned
    assert "[REDACTED]" in cleaned
    assert "[REDACTED_EMAIL]" in cleaned
    assert "[REDACTED_PHONE]" in cleaned


def test_sensitive_data_log_filter_redacts_args_and_message():
    log_filter = SensitiveDataLogFilter()
    record = logging.LogRecord(
        name="matrimonyhub.test",
        level=logging.WARNING,
        pathname=__file__,
        lineno=42,
        msg="Failed login for user %s with header %s",
        args=("member@example.com", "Bearer top-secret-jwt"),
        exc_info=None,
    )
    assert log_filter.filter(record) is True
    rendered = record.getMessage()
    assert "member@example.com" not in rendered
    assert "top-secret-jwt" not in rendered
    assert "[REDACTED_EMAIL]" in rendered
    assert "Bearer [REDACTED]" in rendered


@pytest.mark.django_db
def test_frontend_telemetry_endpoint_validation_and_redaction(caplog):
    client = APIClient()
    with caplog.at_level(logging.WARNING, logger="matrimonyhub.frontend"):
        resp = client.post(
            "/api/v1/telemetry/frontend/",
            {
                "kind": "api_error",
                "route": "/profiles/123e4567-e89b-12d3-a456-426614174000?secret=abc",
                "status_code": 403,
                "message": "Bearer jwt-token-999 failed for test@example.com",
            },
            format="json",
        )
    assert resp.status_code == 202
    assert resp.json()["status"] == "accepted"
    assert "jwt-token-999" not in caplog.text
    assert "test@example.com" not in caplog.text
    assert "/profiles/{uuid}" in caplog.text

    perf_resp = client.post(
        "/api/v1/telemetry/frontend/",
        {"kind": "page_load", "route": "/matches", "duration_ms": 214.5},
        format="json",
    )
    assert perf_resp.status_code == 202

    invalid_resp = client.post(
        "/api/v1/telemetry/frontend/",
        {"kind": "unknown_kind", "route": "/matches"},
        format="json",
    )
    assert invalid_resp.status_code == 400


def test_live_otlp_pipeline_exports_traces_metrics_and_redacted_logs(tmp_path):
    """Boot Django with OTEL_ENABLED=true against an in-process OTLP HTTP collector and verify payloads."""
    captured = {"traces": [], "metrics": [], "logs": []}
    lock = threading.Lock()

    class CollectorHandler(BaseHTTPRequestHandler):
        def do_POST(self):
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length)
            with lock:
                if self.path == "/v1/traces":
                    captured["traces"].append(body)
                elif self.path == "/v1/metrics":
                    captured["metrics"].append(body)
                elif self.path == "/v1/logs":
                    captured["logs"].append(body)
            self.send_response(200)
            self.send_header("Content-Type", "application/x-protobuf")
            self.end_headers()
            self.wfile.write(b"")

        def log_message(self, format, *args):  # noqa: A002
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), CollectorHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    repo_root = Path(__file__).resolve().parents[2]
    backend_dir = repo_root / "backend"
    env = os.environ.copy()
    env.update(
        {
            "DJANGO_DEBUG": "True",
            "DJANGO_ALLOWED_HOSTS": "127.0.0.1,localhost,testserver",
            "OTEL_ENABLED": "true",
            "OTEL_SERVICE_NAME": "matrimonyhub-backend-test",
            "OTEL_DEPLOYMENT_ENVIRONMENT": "ci-test",
            "OTEL_EXPORTER_OTLP_ENDPOINT": f"http://127.0.0.1:{port}",
            "OTEL_METRIC_EXPORT_INTERVAL": "200",
            "USE_POSTGRES": "False",
            "PYTHONPATH": str(backend_dir),
        }
    )

    probe_script = """
import os, logging
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django
django.setup()
from django.core.management import call_command
from rest_framework.test import APIClient
from observability.metrics import record_exception
from observability.otel import configure_opentelemetry, force_flush_telemetry

assert configure_opentelemetry() is True
call_command("migrate", verbosity=0)

client = APIClient()
assert client.get("/api/v1/health/").status_code == 200
assert client.post(
    "/api/v1/auth/login/",
    {"email": "synthetic.invalid@example.com", "password": "WrongPassword123!"},
    format="json",
).status_code in (400, 401)
assert client.post(
    "/api/v1/telemetry/frontend/",
    {"kind": "api_error", "route": "/dashboard", "status_code": 500, "message": "Bearer SecretTokenXYZ"},
    format="json",
).status_code == 202

# Controlled synthetic exception and redacted warning log
record_exception(exception_type="SyntheticProbeError", route="/api/v1/probe/")
logging.getLogger("matrimonyhub.probe").error(
    "Controlled test error for synthetic.invalid@example.com token=LeakCheckSecret99"
)

force_flush_telemetry(5000)
"""
    try:
        proc = subprocess.run(
            [sys.executable, "-c", probe_script],
            cwd=str(tmp_path),
            env=env,
            capture_output=True,
            text=True,
            timeout=30,
        )
        assert proc.returncode == 0, f"Probe failed:\nSTDOUT:{proc.stdout}\nSTDERR:{proc.stderr}"
    finally:
        server.shutdown()
        server.server_close()

    with lock:
        trace_payloads = list(captured["traces"])
        metric_payloads = list(captured["metrics"])
        log_payloads = list(captured["logs"])

    assert len(trace_payloads) > 0, "Expected OTLP traces to be exported"
    assert len(metric_payloads) > 0, "Expected OTLP metrics to be exported"
    assert len(log_payloads) > 0, "Expected OTLP logs to be exported"

    span_names: list[str] = []
    for raw_trace in trace_payloads:
        req = ExportTraceServiceRequest()
        req.ParseFromString(raw_trace)
        for rs in req.resource_spans:
            for ss in rs.scope_spans:
                for span in ss.spans:
                    span_names.append(span.name)

    metric_names: list[str] = []
    for raw_metric in metric_payloads:
        req = ExportMetricsServiceRequest()
        req.ParseFromString(raw_metric)
        for rm in req.resource_metrics:
            for sm in rm.scope_metrics:
                for m in sm.metrics:
                    metric_names.append(m.name)

    log_bodies: list[str] = []
    for raw_log in log_payloads:
        req = ExportLogsServiceRequest()
        req.ParseFromString(raw_log)
        for rl in req.resource_logs:
            for sl in rl.scope_logs:
                for rec in sl.log_records:
                    log_bodies.append(rec.body.string_value)

    assert len(span_names) > 0
    assert "matrimonyhub.http.requests" in metric_names
    assert "matrimonyhub.db.health_checks" in metric_names
    assert "matrimonyhub.auth.events" in metric_names
    assert "matrimonyhub.frontend.errors" in metric_names
    assert "matrimonyhub.app.exceptions" in metric_names

    joined_logs = "\n".join(log_bodies)
    assert "Controlled test error" in joined_logs
    assert "WrongPassword123!" not in joined_logs
    assert "SecretTokenXYZ" not in joined_logs
    assert "LeakCheckSecret99" not in joined_logs
    assert "synthetic.invalid@example.com" not in joined_logs
    assert "[REDACTED]" in joined_logs
    assert "[REDACTED_EMAIL]" in joined_logs
