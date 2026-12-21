from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from .managers import normalize_mobile
from .models import User, calculate_age


class UserSummarySerializer(serializers.ModelSerializer):
    age = serializers.IntegerField(read_only=True)
    minimum_marriageable_age = serializers.IntegerField(source="minimum_marriageable_age", read_only=True)
    meets_marriageable_age = serializers.BooleanField(source="meets_marriageable_age", read_only=True)
    profile_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "mobile_number",
            "full_name",
            "date_of_birth",
            "age",
            "gender",
            "profile_for",
            "role",
            "account_status",
            "minimum_marriageable_age",
            "meets_marriageable_age",
            "profile_id",
            "created_at",
        ]
        read_only_fields = fields

    def get_profile_id(self, obj):
        profile = getattr(obj, "matrimonial_profile", None)
        return str(profile.id) if profile else None


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    mobile_number = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True, min_length=10, style={"input_type": "password"})
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=User.Gender.choices)
    profile_for = serializers.ChoiceField(choices=User.ProfileFor.choices, default=User.ProfileFor.SELF)
    terms_accepted = serializers.BooleanField()

    def validate_full_name(self, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_mobile_number(self, value: str) -> str:
        normalized = normalize_mobile(value)
        if not normalized or len(normalized) < 11 or len(normalized) > 16:
            raise serializers.ValidationError(
                "Enter a valid 10-digit Indian mobile number or international number with country code."
            )
        if User.objects.filter(mobile_number=normalized).exists():
            raise serializers.ValidationError("An account with this mobile number already exists.")
        return normalized

    def validate_date_of_birth(self, value):
        if value >= timezone.localdate():
            raise serializers.ValidationError("Date of birth must be in the past.")
        if calculate_age(value) < 18:
            raise serializers.ValidationError("MatrimonyHub is strictly for adults aged 18 and above.")
        return value

    def validate_terms_accepted(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError("You must accept the Terms of Use and Privacy Policy.")
        return value

    def validate(self, attrs):
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("terms_accepted", None)
        password = validated_data.pop("password")
        user = User.objects.create_user(
            password=password,
            terms_accepted_at=timezone.now(),
            **validated_data,
        )
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text="Registered email address or mobile number")
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate(self, attrs):
        raw_identifier = attrs.get("identifier", "").strip()
        password = attrs.get("password", "")
        if not raw_identifier or not password:
            raise serializers.ValidationError("Email/mobile and password are required.")

        candidate_user = None
        if "@" in raw_identifier:
            candidate_user = User.objects.filter(email__iexact=raw_identifier.lower()).first()
        else:
            normalized = normalize_mobile(raw_identifier)
            if normalized:
                candidate_user = User.objects.filter(mobile_number=normalized).first()

        if not candidate_user:
            raise serializers.ValidationError("Invalid login credentials.")

        if candidate_user.account_status == User.AccountStatus.SUSPENDED:
            raise serializers.ValidationError("This account has been suspended by an administrator.")
        if candidate_user.account_status == User.AccountStatus.DEACTIVATED or not candidate_user.is_active:
            raise serializers.ValidationError("This account is deactivated.")

        user = authenticate(
            request=self.context.get("request"),
            username=candidate_user.email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError("Invalid login credentials.")

        attrs["user"] = user
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=10, style={"input_type": "password"})

    def validate(self, attrs):
        try:
            uid = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=uid, is_active=True)
        except Exception as exc:
            raise serializers.ValidationError("Invalid or expired password reset link.") from exc

        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError("Invalid or expired password reset token.")

        validate_password(attrs["new_password"], user=user)
        attrs["user"] = user
        return attrs


class AccountDeleteRequestSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    reason = serializers.CharField(max_length=300, required=False, allow_blank=True)
