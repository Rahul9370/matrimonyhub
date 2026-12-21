from rest_framework.permissions import BasePermission


class IsActiveAccount(BasePermission):
    """Allow access only to non-suspended, active user accounts."""

    message = "Your account is suspended or inactive."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and getattr(user, "account_status", "ACTIVE") == "ACTIVE"
        )


class IsAdminRole(BasePermission):
    """Allow access exclusively to active administrator users."""

    message = "Administrator privileges are required for this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and getattr(user, "account_status", "ACTIVE") == "ACTIVE"
            and (getattr(user, "role", "USER") == "ADMIN" or user.is_staff)
        )
