from opentelemetry import metrics

_meter = None


def _get_meter():
    global _meter
    if _meter is None:
        _meter = metrics.get_meter("matrimonyhub.backend", "1.0.0")
    return _meter


def _counter(name: str, description: str, unit: str = "1"):
    return _get_meter().create_counter(name=name, description=description, unit=unit)


def _histogram(name: str, description: str, unit: str = "ms"):
    return _get_meter().create_histogram(name=name, description=description, unit=unit)


def record_http_request(*, method: str, route: str, status_code: int, duration_ms: float) -> None:
    status_class = f"{status_code // 100}xx"
    attrs = {
        "http.method": method,
        "http.route": route,
        "http.status_code": status_code,
        "http.status_class": status_class,
    }
    _counter("matrimonyhub.http.requests", "Total HTTP API requests").add(1, attrs)
    _histogram("matrimonyhub.http.request.duration", "HTTP API request latency", "ms").record(
        duration_ms,
        {"http.method": method, "http.route": route, "http.status_class": status_class},
    )


def record_exception(*, exception_type: str, route: str) -> None:
    _counter("matrimonyhub.app.exceptions", "Application exceptions").add(
        1,
        {"exception.type": exception_type[:80], "http.route": route},
    )


def record_auth_event(event: str) -> None:
    _counter("matrimonyhub.auth.events", "Authentication lifecycle events").add(1, {"event": event})


def record_profile_event(event: str) -> None:
    _counter("matrimonyhub.profile.events", "Matrimonial profile activity events").add(
        1, {"event": event}
    )


def record_search_event(endpoint: str) -> None:
    _counter("matrimonyhub.search.requests", "Search and matchmaking requests").add(
        1, {"endpoint": endpoint}
    )


def record_interest_event(action: str) -> None:
    _counter("matrimonyhub.interest.events", "Interest workflow actions").add(1, {"action": action})


def record_messaging_event(event: str) -> None:
    _counter("matrimonyhub.messaging.events", "Messaging and permission events").add(
        1, {"event": event}
    )


def record_security_event(event: str, route: str = "") -> None:
    _counter("matrimonyhub.security.events", "Security and authorization events").add(
        1, {"event": event, "http.route": route or "/"}
    )


def record_db_health(*, ok: bool, duration_ms: float) -> None:
    _counter("matrimonyhub.db.health_checks", "Database connectivity checks").add(
        1, {"status": "ok" if ok else "unavailable"}
    )
    _histogram("matrimonyhub.db.health_check.duration", "Database health check latency", "ms").record(
        duration_ms, {"status": "ok" if ok else "unavailable"}
    )


def record_frontend_telemetry(
    *,
    kind: str,
    route: str,
    status_code: int | None = None,
    duration_ms: float | None = None,
) -> None:
    if kind == "page_load" and duration_ms is not None:
        _histogram("matrimonyhub.frontend.page.duration", "Frontend page navigation latency", "ms").record(
            duration_ms, {"frontend.route": route}
        )
        return
    attrs: dict[str, str | int] = {"kind": kind, "frontend.route": route}
    if status_code is not None:
        attrs["http.status_code"] = status_code
    _counter("matrimonyhub.frontend.errors", "Frontend JS, route, and API errors").add(1, attrs)
