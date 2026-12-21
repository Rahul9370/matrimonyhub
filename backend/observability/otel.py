import logging
import os

from opentelemetry import logs, metrics, trace
from opentelemetry.exporter.otlp.proto.http.log_exporter import OTLPLogExporter
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.django import DjangoInstrumentor
from opentelemetry.instrumentation.logging import LoggingInstrumentor
from opentelemetry.instrumentation.logging.handler import LoggingHandler
from opentelemetry.instrumentation.psycopg import PsycopgInstrumentor
from opentelemetry.instrumentation.sqlite3 import SQLite3Instrumentor
from opentelemetry.sdk.logs import LoggerProvider
from opentelemetry.sdk.logs.export import BatchLogRecordProcessor
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

from .redaction import SensitiveDataLogFilter

_INITIALIZED = False
_TRACER_PROVIDER: TracerProvider | None = None
_METER_PROVIDER: MeterProvider | None = None
_LOGGER_PROVIDER: LoggerProvider | None = None


def _parse_resource_attributes() -> dict[str, str]:
    attrs: dict[str, str] = {
        "service.name": os.environ.get("OTEL_SERVICE_NAME", "matrimonyhub-backend").strip()
        or "matrimonyhub-backend",
        "service.version": "1.0.0",
        "deployment.environment": os.environ.get("OTEL_DEPLOYMENT_ENVIRONMENT", "development").strip()
        or "development",
    }
    raw = os.environ.get("OTEL_RESOURCE_ATTRIBUTES", "")
    for pair in raw.split(","):
        if "=" in pair:
            key, val = pair.split("=", 1)
            key = key.strip()
            val = val.strip()
            if key and val:
                attrs[key] = val
    return attrs


def is_otel_enabled() -> bool:
    flag = os.environ.get("OTEL_ENABLED", "").strip().lower()
    if flag in {"0", "false", "no", "off"}:
        return False
    if flag in {"1", "true", "yes", "on"}:
        return True
    return bool(os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT", "").strip())


def configure_opentelemetry(*, force_providers: bool = False) -> bool:
    """Initialize OpenTelemetry traces, metrics, and logs once per process."""
    global _INITIALIZED, _TRACER_PROVIDER, _METER_PROVIDER, _LOGGER_PROVIDER
    if _INITIALIZED and not force_providers:
        return True
    if not is_otel_enabled() and not force_providers:
        return False

    endpoint = os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT", "http://127.0.0.1:4318").rstrip("/")
    resource = Resource.create(_parse_resource_attributes())

    tracer_provider = TracerProvider(resource=resource)
    tracer_provider.add_span_processor(
        BatchSpanProcessor(OTLPSpanExporter(endpoint=f"{endpoint}/v1/traces"))
    )
    trace.set_tracer_provider(tracer_provider)
    _TRACER_PROVIDER = tracer_provider

    metric_reader = PeriodicExportingMetricReader(
        OTLPMetricExporter(endpoint=f"{endpoint}/v1/metrics"),
        export_interval_millis=int(os.environ.get("OTEL_METRIC_EXPORT_INTERVAL", "10000")),
    )
    meter_provider = MeterProvider(resource=resource, metric_readers=[metric_reader])
    metrics.set_meter_provider(meter_provider)
    _METER_PROVIDER = meter_provider

    logger_provider = LoggerProvider(resource=resource)
    logger_provider.add_log_record_processor(
        BatchLogRecordProcessor(OTLPLogExporter(endpoint=f"{endpoint}/v1/logs"))
    )
    logs.set_logger_provider(logger_provider)
    _LOGGER_PROVIDER = logger_provider

    from . import metrics as app_metrics

    class _OtelSafeFilter(SensitiveDataLogFilter):
        def filter(self, record):
            if record.name.startswith("opentelemetry."):
                return False
            if hasattr(record, "request"):
                delattr(record, "request")
            return super().filter(record)

    app_metrics._meter = None
    otel_handler = LoggingHandler(level=logging.INFO, logger_provider=logger_provider)
    otel_handler.addFilter(_OtelSafeFilter())
    root_logger = logging.getLogger()
    root_logger.handlers = [
        h for h in root_logger.handlers if not isinstance(h, LoggingHandler)
    ]
    root_logger.addHandler(otel_handler)

    if not _INITIALIZED:
        DjangoInstrumentor().instrument()
        LoggingInstrumentor().instrument(set_logging_format=False)
        PsycopgInstrumentor().instrument()
        SQLite3Instrumentor().instrument()

    _INITIALIZED = True
    return True


def force_flush_telemetry(timeout_millis: int = 5000) -> None:
    if _TRACER_PROVIDER is not None:
        _TRACER_PROVIDER.force_flush(timeout_millis)
    if _METER_PROVIDER is not None:
        _METER_PROVIDER.force_flush(timeout_millis)
    if _LOGGER_PROVIDER is not None:
        _LOGGER_PROVIDER.force_flush(timeout_millis)
