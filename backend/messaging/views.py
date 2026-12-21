from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import User
from config.permissions import IsActiveAccount
from messaging.models import Conversation, Message
from messaging.serializers import ConversationSerializer, MessageCreateSerializer, MessageSerializer
from notifications.models import Notification
from notifications.services import create_notification
from observability.metrics import record_messaging_event
from profiles.services import has_accepted_interest, is_blocked_between


def _authorize_conversation_pair(user_a, user_b) -> tuple[bool, str | None]:
    if user_a.id == user_b.id:
        return False, "Cannot message yourself."
    if not user_b.is_active or user_b.account_status != "ACTIVE":
        return False, "Recipient account is unavailable."
    if is_blocked_between(user_a, user_b):
        return False, "Messaging is disabled because a block is active between accounts."
    if not has_accepted_interest(user_a, user_b):
        return False, "Messaging is unlocked only after mutual interest acceptance."
    return True, None


class ConversationListView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        convs = (
            Conversation.objects.filter(Q(participant_one=request.user) | Q(participant_two=request.user))
            .select_related(
                "participant_one",
                "participant_one__matrimonial_profile",
                "participant_two",
                "participant_two__matrimonial_profile",
            )
            .prefetch_related(
                "participant_one__matrimonial_profile__photos",
                "participant_two__matrimonial_profile__photos",
            )
        )
        authorized = []
        for conv in convs:
            other = conv.other_participant(request.user)
            ok, _ = _authorize_conversation_pair(request.user, other)
            if ok:
                authorized.append(conv)
        return Response(ConversationSerializer(authorized, many=True, context={"request": request}).data)


class ConversationWithUserView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request, user_id):
        other = get_object_or_404(User, id=user_id)
        ok, error_msg = _authorize_conversation_pair(request.user, other)
        if not ok:
            record_messaging_event("forbidden")
            return Response(
                {"error": {"code": "messaging_forbidden", "message": error_msg}},
                status=status.HTTP_403_FORBIDDEN,
            )
        conv, _ = Conversation.get_or_create_for_users(request.user, other)
        return Response(ConversationSerializer(conv, context={"request": request}).data)


class ConversationMessagesView(APIView):
    permission_classes = [IsActiveAccount]

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "message"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get(self, request, conversation_id):
        conv = get_object_or_404(Conversation, id=conversation_id)
        if not conv.has_participant(request.user):
            record_messaging_event("forbidden")
            return Response(
                {"error": {"code": "forbidden", "message": "You are not a participant in this conversation."}},
                status=status.HTTP_403_FORBIDDEN,
            )
        other = conv.other_participant(request.user)
        ok, error_msg = _authorize_conversation_pair(request.user, other)
        if not ok:
            record_messaging_event("forbidden")
            return Response(
                {"error": {"code": "messaging_forbidden", "message": error_msg}},
                status=status.HTTP_403_FORBIDDEN,
            )

        conv.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        messages = conv.messages.select_related("sender").order_by("created_at")
        return Response(MessageSerializer(messages, many=True, context={"request": request}).data)

    @transaction.atomic
    def post(self, request, conversation_id):
        conv = get_object_or_404(Conversation, id=conversation_id)
        if not conv.has_participant(request.user):
            record_messaging_event("forbidden")
            return Response(
                {"error": {"code": "forbidden", "message": "You are not a participant in this conversation."}},
                status=status.HTTP_403_FORBIDDEN,
            )
        other = conv.other_participant(request.user)
        ok, error_msg = _authorize_conversation_pair(request.user, other)
        if not ok:
            record_messaging_event("forbidden")
            return Response(
                {"error": {"code": "messaging_forbidden", "message": error_msg}},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        msg = Message.objects.create(
            conversation=conv,
            sender=request.user,
            body=serializer.validated_data["body"],
        )
        conv.save(update_fields=["updated_at"])
        record_messaging_event("sent")
        create_notification(
            recipient=other,
            notification_type=Notification.NotificationType.NEW_MESSAGE,
            title="New Message",
            body=f"You received a new message from {request.user.full_name}.",
            target_url="/messages",
        )
        return Response(MessageSerializer(msg, context={"request": request}).data, status=status.HTTP_201_CREATED)
