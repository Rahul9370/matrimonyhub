from django.apps import AppConfig


class ObservabilityConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "observability"

    def ready(self) -> None:
        from .otel import configure_opentelemetry

        configure_opentelemetry()
