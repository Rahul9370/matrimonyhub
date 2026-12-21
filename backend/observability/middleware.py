import logging
import time

from .metrics import record_exception, record_http_request, record_security_event
from .redaction import sanitize_route_path

logger = logging.getLogger("matrimonyhub.http")


class ObservabilityMiddleware:
    """Middleware capturing low-cardinality request metrics, latency, and privacy-safe logs."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.perf_counter()
        route = sanitize_route_path(request.path)
        try:
            response = self.get_response(request)
        except Exception as exc:
            duration_ms = round((time.perf_counter() - start) * 1000.0, 2)
            record_http_request(
                method=request.method,
                route=route,
                status_code=500,
                duration_ms=duration_ms,
            )
            record_exception(exception_type=exc.__class__.__name__, route=route)
            logger.error(
                "http_request method=%s route=%s status=500 duration_ms=%.2f exc=%s",
                request.method,
                route,
                duration_ms,
                exc.__class__.__name__,
            )
            raise

        duration_ms = round((time.perf_counter() - start) * 1000.0, 2)
        status_code = getattr(response, "status_code", 200)
        record_http_request(
            method=request.method,
            route=route,
            status_code=status_code,
            duration_ms=duration_ms,
        )

        if status_code in (401, 403):
            record_security_event("authz_denied", route)
        elif status_code >= 500:
            record_exception(exception_type=f"HTTP_{status_code}", route=route)

        log_fn = logger.warning if status_code >= 400 else logger.info
        log_fn(
            "http_request method=%s route=%s status=%d duration_ms=%.2f",
            request.method,
            route,
            status_code,
            duration_ms,
        )
        return response
