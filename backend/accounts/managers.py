import re
from django.contrib.auth.base_user import BaseUserManager


def normalize_mobile(mobile: str) -> str:
    """Normalize mobile number to digits with leading + if country code provided."""
    cleaned = re.sub(r"[\s\-()]", "", (mobile or "").strip())
    if not cleaned:
        return ""
    if cleaned.startswith("00"):
        cleaned = "+" + cleaned[2:]
    if cleaned.startswith("+"):
        digits = "+" + re.sub(r"\D", "", cleaned[1:])
    else:
        digits_only = re.sub(r"\D", "", cleaned)
        if len(digits_only) == 10:
            digits = f"+91{digits_only}"
        else:
            digits = f"+{digits_only}" if digits_only else ""
    return digits


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email: str, mobile_number: str, password: str | None, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        if not mobile_number:
            raise ValueError("A mobile number is required.")

        email_normalized = self.normalize_email(email).lower()
        mobile_normalized = normalize_mobile(mobile_number)
        if not mobile_normalized:
            raise ValueError("A valid mobile number is required.")

        user = self.model(
            email=email_normalized,
            mobile_number=mobile_normalized,
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.full_clean(exclude=["password"])
        user.save(using=self._db)
        return user

    def create_user(self, email: str, mobile_number: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        extra_fields.setdefault("role", "USER")
        return self._create_user(email, mobile_number, password, **extra_fields)

    def create_superuser(self, email: str, mobile_number: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", "ADMIN")
        extra_fields.setdefault("account_status", "ACTIVE")
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self._create_user(email, mobile_number, password, **extra_fields)
