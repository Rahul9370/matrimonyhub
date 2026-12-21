from django.urls import path

from .views import (
    AdminAuditLogListView,
    AdminDashboardStatsView,
    AdminProfileModerationActionView,
    AdminProfileModerationListView,
    AdminReportActionView,
    AdminReportListView,
    AdminUserListView,
    AdminUserStatusActionView,
)

urlpatterns = [
    path("stats/", AdminDashboardStatsView.as_view(), name="admin-stats"),
    path("users/", AdminUserListView.as_view(), name="admin-users"),
    path("users/<uuid:user_id>/status/", AdminUserStatusActionView.as_view(), name="admin-user-status"),
    path("profiles/", AdminProfileModerationListView.as_view(), name="admin-profiles"),
    path("profiles/<uuid:profile_id>/moderate/", AdminProfileModerationActionView.as_view(), name="admin-profile-moderate"),
    path("reports/", AdminReportListView.as_view(), name="admin-reports"),
    path("reports/<uuid:report_id>/resolve/", AdminReportActionView.as_view(), name="admin-report-resolve"),
    path("audit-logs/", AdminAuditLogListView.as_view(), name="admin-audit-logs"),
]
