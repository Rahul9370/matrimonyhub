from django.conf import settings
from django.contrib import admin
from django.db import connections
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_view(request):
    db_ok = True
    try:
        connections["default"].ensure_connection()
    except Exception:
        db_ok = False
    return Response(
        {
            "status": "ok" if db_ok else "degraded",
            "brand": settings.APP_BRAND_NAME,
            "database": "connected" if db_ok else "unavailable",
        },
        status=200 if db_ok else 503,
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health_view, name="health"),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/profiles/", include("profiles.urls")),
    path("api/v1/preferences/", include("preferences.urls")),
    path("api/v1/matches/", include("matchmaking.urls")),
    path("api/v1/interactions/", include("interactions.urls")),
    path("api/v1/messaging/", include("messaging.urls")),
    path("api/v1/notifications/", include("notifications.urls")),
    path("api/v1/admin/", include("administration.urls")),
]
