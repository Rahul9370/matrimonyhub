import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class PartnerPreference(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="partner_preference",
    )
    min_age = models.PositiveSmallIntegerField(
        default=21,
        validators=[MinValueValidator(18), MaxValueValidator(80)],
    )
    max_age = models.PositiveSmallIntegerField(
        default=35,
        validators=[MinValueValidator(18), MaxValueValidator(80)],
    )
    min_height_cm = models.PositiveSmallIntegerField(
        default=150,
        validators=[MinValueValidator(120), MaxValueValidator(220)],
    )
    max_height_cm = models.PositiveSmallIntegerField(
        default=190,
        validators=[MinValueValidator(120), MaxValueValidator(220)],
    )
    preferred_marital_statuses = models.JSONField(default=list, blank=True)
    preferred_locations = models.JSONField(default=list, blank=True)
    preferred_educations = models.JSONField(default=list, blank=True)
    preferred_occupations = models.JSONField(default=list, blank=True)
    preferred_diets = models.JSONField(default=list, blank=True)
    preferred_religions = models.JSONField(default=list, blank=True)
    preferred_communities = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(check=models.Q(min_age__lte=models.F("max_age")), name="pref_min_age_lte_max_age"),
            models.CheckConstraint(
                check=models.Q(min_height_cm__lte=models.F("max_height_cm")),
                name="pref_min_height_lte_max_height",
            ),
        ]

    def __str__(self) -> str:
        return f"PartnerPreference({self.user.full_name})"

    def clean(self):
        super().clean()
        if self.min_age and self.max_age and self.min_age > self.max_age:
            raise ValidationError({"min_age": "Minimum age cannot exceed maximum age."})
        if self.min_height_cm and self.max_height_cm and self.min_height_cm > self.max_height_cm:
            raise ValidationError({"min_height_cm": "Minimum height cannot exceed maximum height."})
