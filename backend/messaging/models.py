import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Conversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    participant_one = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversations_as_one",
    )
    participant_two = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversations_as_two",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["participant_one", "participant_two"],
                name="unique_conversation_participants",
            ),
            models.CheckConstraint(
                check=~models.Q(participant_one=models.F("participant_two")),
                name="conversation_no_self",
            ),
        ]

    @classmethod
    def canonical_pair(cls, user_a, user_b):
        if str(user_a.id) <= str(user_b.id):
            return user_a, user_b
        return user_b, user_a

    @classmethod
    def get_or_create_for_users(cls, user_a, user_b):
        if user_a.id == user_b.id:
            raise ValidationError("Cannot start a conversation with yourself.")
        one, two = cls.canonical_pair(user_a, user_b)
        return cls.objects.get_or_create(participant_one=one, participant_two=two)

    def has_participant(self, user) -> bool:
        return user.id in {self.participant_one_id, self.participant_two_id}

    def other_participant(self, user):
        if self.participant_one_id == user.id:
            return self.participant_two
        return self.participant_one


class Message(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_messages",
    )
    body = models.TextField(max_length=2000)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["conversation", "created_at"]),
        ]

    def clean(self):
        super().clean()
        if self.body:
            self.body = self.body.strip()
        if not self.body:
            raise ValidationError({"body": "Message cannot be empty."})
