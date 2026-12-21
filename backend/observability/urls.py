from django.urls import path

from .views import FrontendTelemetryView

urlpatterns = [
    path("frontend/", FrontendTelemetryView.as_view(), name="telemetry-frontend"),
]
