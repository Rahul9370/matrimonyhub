from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["-created_at"]
    list_display = ["email", "full_name", "role", "account_status", "is_staff", "created_at"]
    list_filter = ["role", "account_status", "is_staff"]
    search_fields = ["email", "mobile_number", "full_name"]
    readonly_fields = ["id", "created_at", "updated_at", "last_login"]
    fieldsets = (
        (None, {"fields": ("id", "email", "mobile_number", "password")}),
        ("Personal Info", {"fields": ("full_name", "date_of_birth", "gender", "profile_for")}),
        ("Role & Status", {"fields": ("role", "account_status", "is_active", "is_staff", "is_superuser")}),
        ("Audit", {"fields": ("terms_accepted_at", "deletion_requested_at", "last_login", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "mobile_number",
                    "full_name",
                    "date_of_birth",
                    "gender",
                    "password1",
                    "password2",
                ),
            },
        ),
    )
