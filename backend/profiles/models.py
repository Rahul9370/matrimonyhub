import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


def private_photo_upload_to(instance, filename: str) -> str:
    ext = Path(filename).suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        ext = ".jpg"
    return f"profile_photos/{instance.profile_id}/{uuid.uuid4().hex}{ext}"


class MatrimonialProfile(models.Model):
    class MaritalStatus(models.TextChoices):
        NEVER_MARRIED = "NEVER_MARRIED", "Never Married"
        DIVORCED = "DIVORCED", "Divorced"
        WIDOWED = "WIDOWED", "Widowed"
        AWAITING_DIVORCE = "AWAITING_DIVORCE", "Awaiting Divorce"

    class Diet(models.TextChoices):
        VEGETARIAN = "VEGETARIAN", "Vegetarian"
        EGGETARIAN = "EGGETARIAN", "Eggetarian"
        NON_VEGETARIAN = "NON_VEGETARIAN", "Non-Vegetarian"
        JAIN = "JAIN", "Jain"
        VEGAN = "VEGAN", "Vegan"
        OTHER = "OTHER", "Other"

    class LifestyleChoice(models.TextChoices):
        NO = "NO", "No"
        OCCASIONALLY = "OCCASIONALLY", "Occasionally"
        YES = "YES", "Yes"
        PREFER_NOT_TO_SAY = "PREFER_NOT_TO_SAY", "Prefer not to say"

    class FamilyType(models.TextChoices):
        NUCLEAR = "NUCLEAR", "Nuclear"
        JOINT = "JOINT", "Joint"
        OTHER = "OTHER", "Other"

    class FamilyValues(models.TextChoices):
        TRADITIONAL = "TRADITIONAL", "Traditional"
        MODERATE = "MODERATE", "Moderate"
        LIBERAL = "LIBERAL", "Liberal"

    class ProfileVisibility(models.TextChoices):
        REGISTERED_USERS = "REGISTERED_USERS", "Registered Members"
        MATCHES_ONLY = "MATCHES_ONLY", "Compatible Matches Only"
        HIDDEN = "HIDDEN", "Hidden"

    class PhotoVisibility(models.TextChoices):
        REGISTERED_USERS = "REGISTERED_USERS", "Registered Members"
        ACCEPTED_INTERESTS = "ACCEPTED_INTERESTS", "Accepted Interests Only"
        HIDDEN = "HIDDEN", "Hidden"

    class ContactVisibility(models.TextChoices):
        ACCEPTED_INTERESTS = "ACCEPTED_INTERESTS", "Accepted Interests Only"
        HIDDEN = "HIDDEN", "Hidden"

    class ModerationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Review"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="matrimonial_profile",
    )

    # 1. Basic & 2. Personal Information
    headline = models.CharField(max_length=160, blank=True, default="")
    about_me = models.TextField(blank=True, default="")
    marital_status = models.CharField(
        max_length=24,
        choices=MaritalStatus.choices,
        default=MaritalStatus.NEVER_MARRIED,
        db_index=True,
    )
    height_cm = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(120), MaxValueValidator(220)],
    )
    mother_tongue = models.CharField(max_length=60, blank=True, default="", db_index=True)
    religion = models.CharField(max_length=60, blank=True, default="")
    community = models.CharField(max_length=80, blank=True, default="")
    show_community_details = models.BooleanField(default=False)

    # 3. Education Details
    highest_education = models.CharField(max_length=80, blank=True, default="", db_index=True)
    education_details = models.CharField(max_length=160, blank=True, default="")

    # 4. Employment Information
    occupation = models.CharField(max_length=80, blank=True, default="", db_index=True)
    employer_name = models.CharField(max_length=120, blank=True, default="")
    annual_income_range = models.CharField(max_length=40, blank=True, default="")

    # 5. Family Details
    family_type = models.CharField(
        max_length=24,
        choices=FamilyType.choices,
        default=FamilyType.NUCLEAR,
    )
    father_occupation = models.CharField(max_length=100, blank=True, default="")
    mother_occupation = models.CharField(max_length=100, blank=True, default="")
    siblings_count = models.PositiveSmallIntegerField(
        default=0,
        validators=[MaxValueValidator(15)],
    )
    family_values = models.CharField(
        max_length=24,
        choices=FamilyValues.choices,
        default=FamilyValues.MODERATE,
    )
    family_location = models.CharField(max_length=120, blank=True, default="")

    # 6. Location Information
    city = models.CharField(max_length=80, blank=True, default="", db_index=True)
    state = models.CharField(max_length=80, blank=True, default="", db_index=True)
    country = models.CharField(max_length=80, blank=True, default="India", db_index=True)

    # 7. Lifestyle and Interests
    diet = models.CharField(
        max_length=24,
        choices=Diet.choices,
        default=Diet.VEGETARIAN,
    )
    smoking = models.CharField(
        max_length=24,
        choices=LifestyleChoice.choices,
        default=LifestyleChoice.NO,
    )
    drinking = models.CharField(
        max_length=24,
        choices=LifestyleChoice.choices,
        default=LifestyleChoice.NO,
    )
    hobbies = models.TextField(blank=True, default="")

    # 8. Optional Horoscope Information
    horoscope_enabled = models.BooleanField(default=False)
    rashi = models.CharField(max_length=40, blank=True, default="")
    nakshatra = models.CharField(max_length=40, blank=True, default="")
    birth_time = models.CharField(max_length=20, blank=True, default="")
    birth_place = models.CharField(max_length=80, blank=True, default="")

    # 11. Privacy Settings & Moderation
    profile_visibility = models.CharField(
        max_length=24,
        choices=ProfileVisibility.choices,
        default=ProfileVisibility.REGISTERED_USERS,
    )
    photo_visibility = models.CharField(
        max_length=24,
        choices=PhotoVisibility.choices,
        default=PhotoVisibility.REGISTERED_USERS,
    )
    contact_visibility = models.CharField(
        max_length=24,
        choices=ContactVisibility.choices,
        default=ContactVisibility.ACCEPTED_INTERESTS,
    )
    moderation_status = models.CharField(
        max_length=24,
        choices=ModerationStatus.choices,
        default=ModerationStatus.PENDING,
        db_index=True,
    )
    moderation_notes = models.TextField(blank=True, default="")
    is_published = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["is_published", "moderation_status", "profile_visibility"]),
            models.Index(fields=["country", "state", "city"]),
        ]

    def __str__(self) -> str:
        return f"Profile({self.user.full_name})"

    @property
    def completion_percentage(self) -> int:
        tracked = [
            bool(self.headline),
            bool(self.about_me),
            self.height_cm is not None,
            bool(self.mother_tongue),
            bool(self.highest_education),
            bool(self.occupation),
            bool(self.city),
            bool(self.state),
            bool(self.father_occupation or self.mother_occupation),
            bool(self.hobbies),
        ]
        completed = sum(1 for item in tracked if item)
        return int(round((completed / len(tracked)) * 100))

    def clean(self):
        super().clean()
        if self.is_published and self.user_id and not self.user.meets_marriageable_age():
            min_age = self.user.minimum_marriageable_age()
            raise ValidationError(
                {
                    "is_published": (
                        f"Profile cannot be published until the registrant meets the configured "
                        f"minimum marriageable age threshold ({min_age} years)."
                    )
                }
            )


class ProfilePhoto(models.Model):
    class ModerationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Review"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    profile = models.ForeignKey(
        MatrimonialProfile,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    image = models.ImageField(upload_to=private_photo_upload_to)
    is_primary = models.BooleanField(default=False)
    moderation_status = models.CharField(
        max_length=24,
        choices=ModerationStatus.choices,
        default=ModerationStatus.APPROVED,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_primary", "-created_at"]

    def __str__(self) -> str:
        return f"Photo({self.profile_id}, primary={self.is_primary})"


class ProfileView(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    viewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="viewed_profiles",
    )
    viewed_profile = models.ForeignKey(
        MatrimonialProfile,
        on_delete=models.CASCADE,
        related_name="profile_views",
    )
    viewed_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        ordering = ["-viewed_at"]
        constraints = [
            models.UniqueConstraint(fields=["viewer", "viewed_profile"], name="unique_viewer_profile"),
        ]
