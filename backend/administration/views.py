from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from administration.models import AuditLog
from administration.serializers import (
    AdminAuditLogSerializer,
    AdminProfileModerationSerializer,
    AdminReportSerializer,
    AdminUserSerializer,
)
from administration.services import record_audit_log
from config.permissions import IsAdminRole
from interactions.models import ReportedProfile
from notifications.models import Notification
from notifications.services import create_notification
from profiles.models import MatrimonialProfile


class AdminDashboardStatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        last_7_days = timezone.now() - timedelta(days=7)
        recent_users = User.objects.order_by("-created_at")[:8]
        return Response(
            {
                "total_users": User.objects.count(),
                "active_profiles": MatrimonialProfile.objects.filter(
                    is_published=True,
                    moderation_status=MatrimonialProfile.ModerationStatus.APPROVED,
                    user__account_status=User.AccountStatus.ACTIVE,
                ).count(),
                "pending_approvals": MatrimonialProfile.objects.filter(
                    moderation_status=MatrimonialProfile.ModerationStatus.PENDING
                ).count(),
                "suspended_accounts": User.objects.filter(account_status=User.AccountStatus.SUSPENDED).count(),
                "open_reports": ReportedProfile.objects.filter(
                    status__in=[ReportedProfile.Status.OPEN, ReportedProfile.Status.UNDER_REVIEW]
                ).count(),
                "registrations_last_7_days": User.objects.filter(created_at__gte=last_7_days).count(),
                "recent_registrations": AdminUserSerializer(recent_users, many=True).data,
            }
        )


class AdminUserListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = User.objects.select_related("matrimonial_profile").order_by("-created_at")
        status_filter = request.query_params.get("account_status", "").strip().upper()
        if status_filter:
            qs = qs.filter(account_status=status_filter)
        return Response(AdminUserSerializer(qs[:100], many=True).data)


class AdminUserStatusActionView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request, user_id):
        target = get_object_or_404(User, id=user_id)
        if target.id == request.user.id:
            return Response(
                {"error": {"code": "invalid_action", "message": "Administrators cannot suspend their own account."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = str(request.data.get("action", "")).lower()
        if action == "suspend":
            target.account_status = User.AccountStatus.SUSPENDED
            target.is_active = False
            target.save(update_fields=["account_status", "is_active", "updated_at"])
            if hasattr(target, "matrimonial_profile"):
                target.matrimonial_profile.is_published = False
                target.matrimonial_profile.save(update_fields=["is_published", "updated_at"])
        elif action == "activate":
            target.account_status = User.AccountStatus.ACTIVE
            target.is_active = True
            target.save(update_fields=["account_status", "is_active", "updated_at"])
        else:
            return Response(
                {"error": {"code": "invalid_action", "message": "Action must be 'suspend' or 'activate'."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        record_audit_log(
            actor=request.user,
            action=f"ADMIN_USER_{action.upper()}",
            target_type="User",
            target_id=target.id,
            request=request,
        )
        return Response(AdminUserSerializer(target).data)


class AdminProfileModerationListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = MatrimonialProfile.objects.select_related("user").order_by("-updated_at")
        mod_status = request.query_params.get("moderation_status", "").strip().upper()
        if mod_status:
            qs = qs.filter(moderation_status=mod_status)
        return Response(AdminProfileModerationSerializer(qs[:100], many=True).data)


class AdminProfileModerationActionView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request, profile_id):
        profile = get_object_or_404(MatrimonialProfile.objects.select_related("user"), id=profile_id)
        decision = str(request.data.get("decision", "")).upper()
        notes = str(request.data.get("notes", "")).strip()
        if decision not in {
            MatrimonialProfile.ModerationStatus.APPROVED,
            MatrimonialProfile.ModerationStatus.REJECTED,
            MatrimonialProfile.ModerationStatus.PENDING,
        }:
            return Response(
                {"error": {"code": "invalid_decision", "message": "Decision must be APPROVED, REJECTED, or PENDING."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.moderation_status = decision
        profile.moderation_notes = notes
        if decision == MatrimonialProfile.ModerationStatus.REJECTED:
            profile.is_published = False
        profile.save(update_fields=["moderation_status", "moderation_notes", "is_published", "updated_at"])

        create_notification(
            recipient=profile.user,
            notification_type=Notification.NotificationType.PROFILE_MODERATION,
            title=f"Profile Moderation: {decision.title()}",
            body=notes or f"Your matrimonial profile status was updated to {decision.lower()}.",
            target_url="/profile/edit",
        )
        record_audit_log(
            actor=request.user,
            action=f"ADMIN_PROFILE_{decision}",
            target_type="MatrimonialProfile",
            target_id=profile.id,
            request=request,
        )
        return Response(AdminProfileModerationSerializer(profile).data)


class AdminReportListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = ReportedProfile.objects.select_related(
            "reporter",
            "reported_user",
            "reported_user__matrimonial_profile",
        ).order_by("-created_at")
        report_status = request.query_params.get("status", "").strip().upper()
        if report_status:
            qs = qs.filter(status=report_status)
        return Response(AdminReportSerializer(qs[:100], many=True).data)


class AdminReportActionView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request, report_id):
        report = get_object_or_404(ReportedProfile.objects.select_related("reported_user"), id=report_id)
        new_status = str(request.data.get("status", "")).upper()
        resolution_notes = str(request.data.get("resolution_notes", "")).strip()
        suspend_reported_user = bool(request.data.get("suspend_reported_user", False))

        if new_status not in {
            ReportedProfile.Status.UNDER_REVIEW,
            ReportedProfile.Status.RESOLVED,
            ReportedProfile.Status.DISMISSED,
        }:
            return Response(
                {"error": {"code": "invalid_status", "message": "Status must be UNDER_REVIEW, RESOLVED, or DISMISSED."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        report.status = new_status
        report.resolution_notes = resolution_notes
        report.reviewed_by = request.user
        report.save(update_fields=["status", "resolution_notes", "reviewed_by", "updated_at"])

        if suspend_reported_user and report.reported_user_id != request.user.id:
            target = report.reported_user
            target.account_status = User.AccountStatus.SUSPENDED
            target.is_active = False
            target.save(update_fields=["account_status", "is_active", "updated_at"])
            if hasattr(target, "matrimonial_profile"):
                target.matrimonial_profile.is_published = False
                target.matrimonial_profile.save(update_fields=["is_published", "updated_at"])

        record_audit_log(
            actor=request.user,
            action=f"ADMIN_REPORT_{new_status}",
            target_type="ReportedProfile",
            target_id=report.id,
            metadata={"suspended_target": suspend_reported_user},
            request=request,
        )
        return Response(AdminReportSerializer(report).data)


class AdminAuditLogListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        logs = AuditLog.objects.select_related("actor").order_by("-created_at")[:100]
        return Response(AdminAuditLogSerializer(logs, many=True).data)
