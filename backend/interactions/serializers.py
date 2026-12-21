from rest_framework import serializers

from interactions.models import BlockedProfile, Interest, ReportedProfile, ShortlistedProfile
from profiles.serializers import PublicProfileCardSerializer


class InterestSerializer(serializers.ModelSerializer):
    sender_profile = serializers.SerializerMethodField()
    receiver_profile = serializers.SerializerMethodField()

    class Meta:
        model = Interest
        fields = [
            "id",
            "sender",
            "receiver",
            "status",
            "message",
            "responded_at",
            "created_at",
            "updated_at",
            "sender_profile",
            "receiver_profile",
        ]
        read_only_fields = fields

    def get_sender_profile(self, obj):
        profile = getattr(obj.sender, "matrimonial_profile", None)
        if not profile:
            return None
        return PublicProfileCardSerializer(profile, context=self.context).data

    def get_receiver_profile(self, obj):
        profile = getattr(obj.receiver, "matrimonial_profile", None)
        if not profile:
            return None
        return PublicProfileCardSerializer(profile, context=self.context).data


class InterestCreateSerializer(serializers.Serializer):
    target_profile_id = serializers.UUIDField()
    message = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class InterestRespondSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["accept", "reject", "cancel"])


class ShortlistedProfileSerializer(serializers.ModelSerializer):
    profile = PublicProfileCardSerializer(source="target_profile", read_only=True)

    class Meta:
        model = ShortlistedProfile
        fields = ["id", "target_profile", "note", "created_at", "profile"]
        read_only_fields = ["id", "created_at", "profile"]


class ShortlistToggleSerializer(serializers.Serializer):
    target_profile_id = serializers.UUIDField()
    note = serializers.CharField(max_length=250, required=False, allow_blank=True, default="")


class BlockedProfileSerializer(serializers.ModelSerializer):
    blocked_name = serializers.CharField(source="blocked_user.full_name", read_only=True)
    blocked_profile_id = serializers.SerializerMethodField()

    class Meta:
        model = BlockedProfile
        fields = ["id", "blocked_user", "blocked_name", "blocked_profile_id", "reason", "created_at"]
        read_only_fields = fields

    def get_blocked_profile_id(self, obj):
        profile = getattr(obj.blocked_user, "matrimonial_profile", None)
        return str(profile.id) if profile else None


class BlockCreateSerializer(serializers.Serializer):
    target_profile_id = serializers.UUIDField()
    reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class ReportCreateSerializer(serializers.Serializer):
    target_profile_id = serializers.UUIDField()
    reason = serializers.ChoiceField(choices=ReportedProfile.Reason.choices)
    details = serializers.CharField(max_length=1500, min_length=10)
