import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from profiles.models import MatrimonialProfile


class Interest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_interests",
    )
    receiver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_interests",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    message = models.CharField(max_length=300, blank=True, default="")
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["sender", "receiver"], name="unique_interest_sender_receiver"),
            models.CheckConstraint(check=~models.Q(sender=models.F("receiver")), name="interest_no_self"),
        ]
        indexes = [
            models.Index(fields=["receiver", "status"]),
            models.Index(fields=["sender", "status"]),
        ]

    def __str__(self) -> str:
        return f"Interest({self.sender_id} -> {self.receiver_id}: {self.status})"

    def clean(self):
        super().clean()
        if self.sender_id and self.receiver_id and self.sender_id == self.receiver_id:
            raise ValidationError("You cannot send an interest request to yourself.")


class ShortlistedProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="shortlisted_profiles",
    )
    target_profile = models.ForeignKey(
        MatrimonialProfile,
        on_delete=models.CASCADE,
        related_name="shortlisted_by",
    )
    note = models.CharField(max_length=250, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "target_profile"], name="unique_shortlist_user_profile"),
        ]


class BlockedProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="blocked_users",
    )
    blocked_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="blocked_by_users",
    )
    reason = models.CharField(max_length=200, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["blocker", "blocked_user"], name="unique_blocker_blocked"),
            models.CheckConstraint(check=~models.Q(blocker=models.F("blocked_user")), name="block_no_self"),
        ]

    def clean(self):
        super().clean()
        if self.blocker_id and self.blocked_user_id and self.blocker_id == self.blocked_user_id:
            raise ValidationError("You cannot block yourself.")


class ReportedProfile(models.Model):
    class Reason(models.TextChoices):
        FAKE_PROFILE = "FAKE_PROFILE", "Suspected Fake Profile"
        HARASSMENT = "HARASSMENT", "Harassment or Abusive Behavior"
        INAPPROPRIATE_CONTENT = "INAPPROPRIATE_CONTENT", "Inappropriate Content"
        SCAM_OR_FINANCIAL = "SCAM_OR_FINANCIAL", "Scam or Financial Solicitation"
        UNDERAGE_CONCERN = "UNDERAGE_CONCERN", "Underage Concern"
        OTHER = "OTHER", "Other Safety Concern"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        RESOLVED = "RESOLVED", "Resolved"
        DISMISSED = "DISMISSED", "Dismissed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submitted_reports",
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_reports",
    )
    reason = models.CharField(max_length=50, choices=Reason.choices)
    details = models.TextField(max_length=1500)
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_reports",
    )
    resolution_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
        ]
