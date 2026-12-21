from rest_framework import serializers

from accounts.models import User
from administration.models import AuditLog
from interactions.models import ReportedProfile
from profiles.models import MatrimonialProfile


class AdminUserSerializer(serializers.ModelSerializer):
    profile_id = serializers.SerializerMethodField()
    profile_status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "mobile_number",
            "full_name",
            "gender",
            "profile_for",
            "role",
            "account_status",
            "is_active",
            "profile_id",
            "profile_status",
            "created_at",
        ]

    def get_profile_id(self, obj):
        profile = getattr(obj, "matrimonial_profile", None)
        return str(profile.id) if profile else None

    def get_profile_status(self, obj):
        profile = getattr(obj, "matrimonial_profile", None)
        if not profile:
            return None
        return {
            "is_published": profile.is_published,
            "moderation_status": profile.moderation_status,
        }


class AdminProfileModerationSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.CharField(source="user.email", read_only=True)
    age = serializers.IntegerField(source="user.age", read_only=True)
    gender = serializers.CharField(source="user.gender", read_only=True)

    class Meta:
        model = MatrimonialProfile
        fields = [
            "id",
            "full_name",
            "email",
            "age",
            "gender",
            "headline",
            "city",
            "state",
            "highest_education",
            "occupation",
            "is_published",
            "moderation_status",
            "moderation_notes",
            "updated_at",
        ]


class AdminReportSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source="reporter.full_name", read_only=True)
    reported_name = serializers.CharField(source="reported_user.full_name", read_only=True)
    reported_user_status = serializers.CharField(source="reported_user.account_status", read_only=True)
    reported_profile_id = serializers.SerializerMethodField()

    class Meta:
        model = ReportedProfile
        fields = [
            "id",
            "reporter",
            "reporter_name",
            "reported_user",
            "reported_name",
            "reported_user_status",
            "reported_profile_id",
            "reason",
            "details",
            "status",
            "resolution_notes",
            "created_at",
            "updated_at",
        ]

    def get_reported_profile_id(self, obj):
        profile = getattr(obj.reported_user, "matrimonial_profile", None)
        return str(profile.id) if profile else None


class AdminAuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.CharField(source="actor.email", read_only=True, default="system")

    class Meta:
        model = AuditLog
        fields = ["id", "actor_email", "action", "target_type", "target_id", "metadata", "ip_address", "created_at"]
