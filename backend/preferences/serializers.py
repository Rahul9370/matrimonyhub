from rest_framework import serializers

from preferences.models import PartnerPreference


class PartnerPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = PartnerPreference
        fields = [
            "id",
            "min_age",
            "max_age",
            "min_height_cm",
            "max_height_cm",
            "preferred_marital_statuses",
            "preferred_locations",
            "preferred_educations",
            "preferred_occupations",
            "preferred_diets",
            "preferred_religions",
            "preferred_communities",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate(self, attrs):
        min_age = attrs.get("min_age", getattr(self.instance, "min_age", 21))
        max_age = attrs.get("max_age", getattr(self.instance, "max_age", 35))
        if min_age > max_age:
            raise serializers.ValidationError({"min_age": "Minimum age cannot exceed maximum age."})

        min_h = attrs.get("min_height_cm", getattr(self.instance, "min_height_cm", 150))
        max_h = attrs.get("max_height_cm", getattr(self.instance, "max_height_cm", 190))
        if min_h > max_h:
            raise serializers.ValidationError({"min_height_cm": "Minimum height cannot exceed maximum height."})
        return attrs
