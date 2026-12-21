import uuid
from datetime import date

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone

from .managers import UserManager

mobile_validator = RegexValidator(
    regex=r"^\+[1-9]\d{9,14}$",
    message="Mobile number must be in valid international format (e.g., +919876543210).",
)


def calculate_age(dob: date, reference_date: date | None = None) -> int:
    today = reference_date or timezone.localdate()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


class User(AbstractBaseUser, PermissionsMixin):
    class Gender(models.TextChoices):
        MALE = "MALE", "Male"
        FEMALE = "FEMALE", "Female"
        OTHER = "OTHER", "Other"

    class ProfileFor(models.TextChoices):
        SELF = "SELF", "Self"
        SON = "SON", "Son"
        DAUGHTER = "DAUGHTER", "Daughter"
        SIBLING = "SIBLING", "Sibling"
        OTHER = "OTHER", "Other"

    class Role(models.TextChoices):
        USER = "USER", "User"
        ADMIN = "ADMIN", "Administrator"

    class AccountStatus(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        SUSPENDED = "SUSPENDED", "Suspended"
        DEACTIVATED = "DEACTIVATED", "Deactivated"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    mobile_number = models.CharField(
        max_length=20,
        unique=True,
        db_index=True,
        validators=[mobile_validator],
    )
    full_name = models.CharField(max_length=150)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=16, choices=Gender.choices)
    profile_for = models.CharField(max_length=20, choices=ProfileFor.choices, default=ProfileFor.SELF)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.USER, db_index=True)
    account_status = models.CharField(
        max_length=20,
        choices=AccountStatus.choices,
        default=AccountStatus.ACTIVE,
        db_index=True,
    )
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    deletion_requested_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["mobile_number", "full_name", "date_of_birth", "gender"]

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["role", "account_status"]),
        ]

    def __str__(self) -> str:
        return f"{self.full_name} ({self.role})"

    @property
    def age(self) -> int:
        return calculate_age(self.date_of_birth)

    def minimum_marriageable_age(self) -> int:
        if self.gender == self.Gender.FEMALE:
            return settings.LEGAL_MARRIAGE_AGE_FEMALE
        if self.gender == self.Gender.MALE:
            return settings.LEGAL_MARRIAGE_AGE_MALE
        return settings.LEGAL_MARRIAGE_AGE_OTHER

    def meets_marriageable_age(self) -> bool:
        return self.age >= self.minimum_marriageable_age()

    def clean(self):
        super().clean()
        if self.email:
            self.email = self.email.strip().lower()
        if self.date_of_birth:
            if self.date_of_birth >= timezone.localdate():
                raise ValidationError({"date_of_birth": "Date of birth must be in the past."})
            if self.age < 18:
                raise ValidationError(
                    {"date_of_birth": "You must be at least 18 years old to register an account."}
                )
