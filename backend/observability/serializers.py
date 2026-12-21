from rest_framework import serializers

from .redaction import redact_sensitive_text, sanitize_route_path


class FrontendTelemetrySerializer(serializers.Serializer):
    KIND_CHOICES = [
        ("js_error", "JavaScript Error"),
        ("unhandled_rejection", "Unhandled Promise Rejection"),
        ("route_error", "Route Error"),
        ("api_error", "API Request Error"),
        ("page_load", "Page Performance"),
    ]

    kind = serializers.ChoiceField(choices=KIND_CHOICES)
    route = serializers.CharField(max_length=160)
    status_code = serializers.IntegerField(min_value=100, max_value=599, required=False, allow_null=True)
    duration_ms = serializers.FloatField(min_value=0.0, max_value=120000.0, required=False, allow_null=True)
    message = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")

    def validate_route(self, value: str) -> str:
        return sanitize_route_path(value)

    def validate_message(self, value: str) -> str:
        return redact_sensitive_text(value)[:300]
