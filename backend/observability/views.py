import logging

from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .metrics import record_frontend_telemetry
from .serializers import FrontendTelemetrySerializer

logger = logging.getLogger("matrimonyhub.frontend")


class FrontendTelemetryView(APIView):
    """Privacy-safe backend proxy for frontend errors and performance metrics."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "telemetry"

    def post(self, request):
        serializer = FrontendTelemetrySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        kind = data["kind"]
        route = data["route"]
        status_code = data.get("status_code")
        duration_ms = data.get("duration_ms")
        message = data.get("message", "")

        record_frontend_telemetry(
            kind=kind,
            route=route,
            status_code=status_code,
            duration_ms=duration_ms,
        )

        if kind != "page_load":
            logger.warning(
                "frontend_telemetry kind=%s route=%s status=%s message=%s",
                kind,
                route,
                status_code if status_code is not None else "-",
                message or "-",
            )

        return Response({"status": "accepted"}, status=status.HTTP_202_ACCEPTED)
