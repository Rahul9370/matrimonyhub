import logging
import re

_UUID_SEGMENT_RE = re.compile(
    r"/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?=/|$)"
)
_NUMERIC_SEGMENT_RE = re.compile(r"/\d+(?=/|$)")
_BEARER_RE = re.compile(r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]+=*")
_KV_SECRET_RE = re.compile(
    r"(?i)\b(password|pass|secret|token|api_key|apikey|authorization|cookie|mh_refresh_token)\s*[:=]\s*([^\s,;\"'&]+)"
)
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+\d{1,3}[\s\-]?)?\d{10,13}(?!\d)")


def sanitize_route_path(path: str) -> str:
    """Normalize dynamic IDs in URL paths so metrics remain low-cardinality and non-identifying."""
    clean = (path or "/").split("?", 1)[0]
    clean = _UUID_SEGMENT_RE.sub("/{uuid}", clean)
    clean = _NUMERIC_SEGMENT_RE.sub("/{id}", clean)
    return clean[:120] or "/"


def redact_sensitive_text(text: str) -> str:
    """Strip credentials, tokens, emails, and phone numbers from telemetry strings."""
    if not text:
        return ""
    value = str(text)
    value = _BEARER_RE.sub("Bearer [REDACTED]", value)
    value = _KV_SECRET_RE.sub(lambda m: f"{m.group(1)}=[REDACTED]", value)
    value = _EMAIL_RE.sub("[REDACTED_EMAIL]", value)
    value = _PHONE_RE.sub("[REDACTED_PHONE]", value)
    return value


class SensitiveDataLogFilter(logging.Filter):
    """Logging filter that redacts PII and secrets before logs reach console or OTLP."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = redact_sensitive_text(record.msg)
        if record.args:
            if isinstance(record.args, dict):
                record.args = {
                    k: redact_sensitive_text(str(v)) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
            elif isinstance(record.args, tuple):
                record.args = tuple(
                    redact_sensitive_text(str(arg)) if isinstance(arg, str) else arg
                    for arg in record.args
                )
        return True
