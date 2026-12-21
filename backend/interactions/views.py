from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from administration.services import record_audit_log
from config.permissions import IsActiveAccount
from interactions.models import BlockedProfile, Interest, ReportedProfile, ShortlistedProfile
from interactions.serializers import (
    BlockCreateSerializer,
    BlockedProfileSerializer,
    InterestCreateSerializer,
    InterestRespondSerializer,
    InterestSerializer,
    ReportCreateSerializer,
    ShortlistedProfileSerializer,
    ShortlistToggleSerializer,
)
from messaging.models import Conversation
from notifications.models import Notification
from notifications.services import create_notification
from observability.metrics import record_interest_event, record_security_event
from profiles.models import MatrimonialProfile
from profiles.services import can_view_profile, is_blocked_between


class InterestListCreateView(APIView):
    permission_classes = [IsActiveAccount]

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "interest"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get(self, request):
        direction = request.query_params.get("direction", "all").lower()
        qs = Interest.objects.select_related(
            "sender",
            "sender__matrimonial_profile",
            "receiver",
            "receiver__matrimonial_profile",
        ).prefetch_related(
            "sender__matrimonial_profile__photos",
            "receiver__matrimonial_profile__photos",
        )
        if direction == "received":
            qs = qs.filter(receiver=request.user)
        elif direction == "sent":
            qs = qs.filter(sender=request.user)
        elif direction == "accepted":
            qs = qs.filter(status=Interest.Status.ACCEPTED).filter(
                Q(sender=request.user) | Q(receiver=request.user)
            )
        else:
            qs = qs.filter(Q(sender=request.user) | Q(receiver=request.user))

        return Response(InterestSerializer(qs, many=True, context={"request": request}).data)

    @transaction.atomic
    def post(self, request):
        serializer = InterestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_profile = get_object_or_404(
            MatrimonialProfile.objects.select_related("user"),
            id=serializer.validated_data["target_profile_id"],
        )
        target_user = target_profile.user

        if target_user.id == request.user.id:
            return Response(
                {"error": {"code": "self_interest", "message": "You cannot send an interest request to yourself."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if is_blocked_between(request.user, target_user) or not can_view_profile(request.user, target_profile):
            return Response(
                {"error": {"code": "unavailable", "message": "You cannot send an interest request to this profile."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        existing = Interest.objects.filter(sender=request.user, receiver=target_user).first()
        if existing:
            if existing.status == Interest.Status.CANCELLED:
                existing.status = Interest.Status.PENDING
                existing.message = serializer.validated_data["message"]
                existing.responded_at = None
                existing.save(update_fields=["status", "message", "responded_at", "updated_at"])
                interest = existing
            else:
                return Response(
                    {
                        "error": {
                            "code": "duplicate_interest",
                            "message": f"An interest request already exists with status {existing.status}.",
                        }
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            reverse_existing = Interest.objects.filter(sender=target_user, receiver=request.user).first()
            if reverse_existing and reverse_existing.status in {Interest.Status.PENDING, Interest.Status.ACCEPTED}:
                return Response(
                    {
                        "error": {
                            "code": "reverse_interest_exists",
                            "message": "This member has already sent you an interest request. Respond to it in Received Interests.",
                        }
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            interest = Interest.objects.create(
                sender=request.user,
                receiver=target_user,
                message=serializer.validated_data["message"],
            )

        record_interest_event("sent")
        create_notification(
            recipient=target_user,
            notification_type=Notification.NotificationType.INTEREST_RECEIVED,
            title="New Interest Request",
            body=f"{request.user.full_name} expressed interest in your profile.",
            target_url="/interests",
        )
        return Response(InterestSerializer(interest, context={"request": request}).data, status=status.HTTP_201_CREATED)


class InterestRespondView(APIView):
    permission_classes = [IsActiveAccount]

    @transaction.atomic
    def post(self, request, interest_id):
        interest = get_object_or_404(
            Interest.objects.select_related("sender", "receiver"),
            id=interest_id,
        )
        if request.user.id not in {interest.sender_id, interest.receiver_id}:
            return Response(
                {"error": {"code": "forbidden", "message": "You are not authorized to modify this interest."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = InterestRespondSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]

        if interest.status != Interest.Status.PENDING:
            return Response(
                {"error": {"code": "invalid_state", "message": f"Cannot {action} an interest with status {interest.status}."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action in {"accept", "reject"}:
            if request.user.id != interest.receiver_id:
                return Response(
                    {"error": {"code": "forbidden", "message": "Only the recipient can accept or decline an interest."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if is_blocked_between(interest.sender, interest.receiver):
                return Response(
                    {"error": {"code": "blocked", "message": "Action unavailable because one account has blocked the other."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            interest.status = Interest.Status.ACCEPTED if action == "accept" else Interest.Status.REJECTED
            interest.responded_at = timezone.now()
            interest.save(update_fields=["status", "responded_at", "updated_at"])

            if action == "accept":
                Conversation.get_or_create_for_users(interest.sender, interest.receiver)
                create_notification(
                    recipient=interest.sender,
                    notification_type=Notification.NotificationType.INTEREST_ACCEPTED,
                    title="Interest Accepted",
                    body=f"{request.user.full_name} accepted your interest request. You can now message each other.",
                    target_url="/messages",
                )
            else:
                create_notification(
                    recipient=interest.sender,
                    notification_type=Notification.NotificationType.INTEREST_REJECTED,
                    title="Interest Declined",
                    body=f"{request.user.full_name} declined your interest request.",
                    target_url="/interests",
                )
        elif action == "cancel":
            if request.user.id != interest.sender_id:
                return Response(
                    {"error": {"code": "forbidden", "message": "Only the sender can cancel a pending interest."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            interest.status = Interest.Status.CANCELLED
            interest.responded_at = timezone.now()
            interest.save(update_fields=["status", "responded_at", "updated_at"])

        record_interest_event(action)
        return Response(InterestSerializer(interest, context={"request": request}).data)


class ShortlistListCreateView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        items = (
            ShortlistedProfile.objects.filter(user=request.user)
            .select_related("target_profile", "target_profile__user")
            .prefetch_related("target_profile__photos")
        )
        visible_items = [item for item in items if can_view_profile(request.user, item.target_profile)]
        return Response(ShortlistedProfileSerializer(visible_items, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = ShortlistToggleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_profile = get_object_or_404(MatrimonialProfile.objects.select_related("user"), id=serializer.validated_data["target_profile_id"])
        if target_profile.user_id == request.user.id:
            return Response(
                {"error": {"code": "invalid_target", "message": "You cannot shortlist your own profile."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not can_view_profile(request.user, target_profile):
            return Response(
                {"error": {"code": "forbidden", "message": "This profile cannot be shortlisted."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        entry, created = ShortlistedProfile.objects.update_or_create(
            user=request.user,
            target_profile=target_profile,
            defaults={"note": serializer.validated_data.get("note", "")},
        )
        return Response(
            ShortlistedProfileSerializer(entry, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ShortlistDeleteView(APIView):
    permission_classes = [IsActiveAccount]

    def delete(self, request, profile_id):
        deleted, _ = ShortlistedProfile.objects.filter(user=request.user, target_profile_id=profile_id).delete()
        if not deleted:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class BlockListCreateView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        blocks = BlockedProfile.objects.filter(blocker=request.user).select_related(
            "blocked_user", "blocked_user__matrimonial_profile"
        )
        return Response(BlockedProfileSerializer(blocks, many=True).data)

    @transaction.atomic
    def post(self, request):
        serializer = BlockCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_profile = get_object_or_404(MatrimonialProfile.objects.select_related("user"), id=serializer.validated_data["target_profile_id"])
        target_user = target_profile.user
        if target_user.id == request.user.id:
            return Response(
                {"error": {"code": "invalid_target", "message": "You cannot block yourself."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        block, created = BlockedProfile.objects.get_or_create(
            blocker=request.user,
            blocked_user=target_user,
            defaults={"reason": serializer.validated_data.get("reason", "")},
        )
        # Cancel any pending interests and remove shortlist entries
        Interest.objects.filter(
            status=Interest.Status.PENDING
        ).filter(
            Q(sender=request.user, receiver=target_user) | Q(sender=target_user, receiver=request.user)
        ).update(status=Interest.Status.CANCELLED, responded_at=timezone.now())
        ShortlistedProfile.objects.filter(user=request.user, target_profile=target_profile).delete()

        record_security_event("blocked", "/api/v1/interactions/blocks/")
        record_audit_log(
            actor=request.user,
            action="USER_BLOCKED",
            target_type="User",
            target_id=target_user.id,
            request=request,
        )
        return Response(
            BlockedProfileSerializer(block).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class BlockDeleteView(APIView):
    permission_classes = [IsActiveAccount]

    def delete(self, request, user_id):
        deleted, _ = BlockedProfile.objects.filter(blocker=request.user, blocked_user_id=user_id).delete()
        if not deleted:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReportCreateView(APIView):
    permission_classes = [IsActiveAccount]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "report"

    def post(self, request):
        serializer = ReportCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_profile = get_object_or_404(MatrimonialProfile.objects.select_related("user"), id=serializer.validated_data["target_profile_id"])
        if target_profile.user_id == request.user.id:
            return Response(
                {"error": {"code": "invalid_target", "message": "You cannot report your own profile."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        report = ReportedProfile.objects.create(
            reporter=request.user,
            reported_user=target_profile.user,
            reason=serializer.validated_data["reason"],
            details=serializer.validated_data["details"],
        )
        record_security_event("reported", "/api/v1/interactions/reports/")
        record_audit_log(
            actor=request.user,
            action="PROFILE_REPORTED",
            target_type="ReportedProfile",
            target_id=report.id,
            metadata={"reason": report.reason},
            request=request,
        )
        return Response(
            {
                "id": str(report.id),
                "status": report.status,
                "detail": "Your safety report has been submitted for administrative review.",
            },
            status=status.HTTP_201_CREATED,
        )
