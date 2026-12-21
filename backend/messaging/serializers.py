from rest_framework import serializers

from messaging.models import Conversation, Message
from profiles.serializers import PublicProfileCardSerializer


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)
    is_mine = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ["id", "conversation", "sender", "sender_name", "is_mine", "body", "is_read", "created_at"]
        read_only_fields = fields

    def get_is_mine(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.sender_id == request.user.id)


class MessageCreateSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=2000, min_length=1)

    def validate_body(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Message cannot be empty.")
        return cleaned


class ConversationSerializer(serializers.ModelSerializer):
    other_user = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ["id", "other_user", "last_message", "unread_count", "updated_at"]

    def get_other_user(self, obj):
        request = self.context.get("request")
        other = obj.other_participant(request.user)
        profile = getattr(other, "matrimonial_profile", None)
        return {
            "id": str(other.id),
            "full_name": other.full_name,
            "profile_id": str(profile.id) if profile else None,
            "profile_card": PublicProfileCardSerializer(profile, context=self.context).data if profile else None,
        }

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at").first()
        if not msg:
            return None
        return {
            "id": str(msg.id),
            "body": msg.body,
            "sender_id": str(msg.sender_id),
            "created_at": msg.created_at,
        }

    def get_unread_count(self, obj):
        request = self.context.get("request")
        return obj.messages.filter(is_read=False).exclude(sender=request.user).count()
