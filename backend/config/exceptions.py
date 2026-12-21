import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from observability.metrics import record_exception
from observability.redaction import sanitize_route_path

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Centralized DRF exception handler returning safe, uniform error payloads."""
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
        return Response(
            {"error": {"code": "validation_error", "message": "Validation failed.", "details": detail}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is not None:
        return Response(
            {
                "error": {
                    "code": getattr(exc, "default_code", "api_error"),
                    "message": _extract_message(response.data),
                    "details": response.data,
                }
            },
            status=response.status_code,
            headers=response.headers,
        )

    req = context.get("request")
    route = sanitize_route_path(getattr(req, "path", "/")) if req else "/"
    record_exception(exception_type=exc.__class__.__name__, route=route)
    logger.exception(
        "Unhandled server exception in view=%s route=%s",
        context.get("view").__class__.__name__ if context.get("view") else "unknown",
        route,
    )
    return Response(
        {"error": {"code": "server_error", "message": "An unexpected error occurred. Please try again later."}},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def _extract_message(data) -> str:
    if isinstance(data, dict):
        if "detail" in data:
            return str(data["detail"])
        for value in data.values():
            if isinstance(value, list) and value:
                return str(value[0])
            if isinstance(value, str):
                return value
    elif isinstance(data, list) and data:
        return str(data[0])
    return "Request could not be processed."
