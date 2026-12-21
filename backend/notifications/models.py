import uuid

from django.conf import settings
from django.db import models


class Notification(models.Model):
    class NotificationType(models.TextChoices):
        INTEREST_RECEIVED = "INTEREST_RECEIVED", "Interest Received"
        INTEREST_ACCEPTED = "INTEREST_ACCEPTED", "Interest Accepted"
        INTEREST_REJECTED = "INTEREST_REJECTED", "Interest Declined"
        NEW_MESSAGE = "NEW_MESSAGE", "New Message"
        MATCH_SUGGESTION = "MATCH_SUGGESTION", "Match Suggestion"
        PROFILE_MODERATION = "PROFILE_MODERATION", "Profile Moderation"
        ACCOUNT_ALERT = "ACCOUNT_ALERT", "Account Alert"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    notification_type = models.CharField(max_length=32, choices=NotificationType.choices)
    title = models.CharField(max_length=140)
    body = models.CharField(max_length=400)
    target_url = models.CharField(max_length=200, blank=True, default="")
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"Notification({self.recipient_id}: {self.notification_type})"
