from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from administration.services import record_audit_log
from config.permissions import IsActiveAccount
from observability.metrics import record_auth_event
from preferences.models import PartnerPreference
from profiles.models import MatrimonialProfile

from .models import User
from .serializers import (
    AccountDeleteRequestSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSummarySerializer,
)


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path=settings.REFRESH_COOKIE_PATH,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path=settings.REFRESH_COOKIE_PATH,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "register"

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Provision empty draft profile & partner preference immediately
        MatrimonialProfile.objects.create(user=user)
        PartnerPreference.objects.create(user=user)

        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        record_audit_log(
            actor=user,
            action="USER_REGISTERED",
            target_type="User",
            target_id=user.id,
            metadata={"profile_for": user.profile_for},
            request=request,
        )
        record_auth_event("register_success")
        response = Response(
            {
                "access_token": access_token,
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )
        _set_refresh_cookie(response, str(refresh))
        return response


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        if not serializer.is_valid():
            record_auth_event("login_failed")
            record_audit_log(
                action="LOGIN_FAILED",
                target_type="User",
                metadata={"reason": "invalid_credentials_or_inactive"},
                request=request,
            )
            return Response(
                {"error": {"code": "authentication_failed", "message": _first_error(serializer.errors)}},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        user = serializer.validated_data["user"]
        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        record_auth_event("login_success")
        record_audit_log(
            actor=user,
            action="LOGIN_SUCCEEDED",
            target_type="User",
            target_id=user.id,
            request=request,
        )
        response = Response(
            {
                "access_token": access_token,
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        _set_refresh_cookie(response, str(refresh))
        return response


class RefreshCookieView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        cookie_token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if not cookie_token:
            record_auth_event("refresh_failed")
            return Response(
                {"error": {"code": "missing_refresh_token", "message": "Session expired. Please sign in again."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = TokenRefreshSerializer(data={"refresh": cookie_token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            record_auth_event("refresh_failed")
            response = Response(
                {"error": {"code": "invalid_refresh_token", "message": "Session expired. Please sign in again."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            _clear_refresh_cookie(response)
            return response

        validated = serializer.validated_data
        # Ensure user is still active and not suspended
        refresh_obj = RefreshToken(validated.get("refresh", cookie_token))
        user_id = refresh_obj.payload.get("user_id")
        user = User.objects.filter(id=user_id, is_active=True, account_status=User.AccountStatus.ACTIVE).first()
        if not user:
            record_auth_event("refresh_failed")
            response = Response(
                {"error": {"code": "account_inactive", "message": "Account is suspended or inactive."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            _clear_refresh_cookie(response)
            return response

        response = Response(
            {
                "access_token": validated["access"],
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        if "refresh" in validated:
            _set_refresh_cookie(response, validated["refresh"])
        return response


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        cookie_token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if cookie_token:
            try:
                token = RefreshToken(cookie_token)
                token.blacklist()
            except TokenError:
                pass
        if request.user and request.user.is_authenticated:
            record_auth_event("logout")
            record_audit_log(
                actor=request.user,
                action="USER_LOGOUT",
                target_type="User",
                target_id=request.user.id,
                request=request,
            )
        response = Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)
        _clear_refresh_cookie(response)
        return response


class MeView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        return Response(UserSummarySerializer(request.user).data, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            send_mail(
                subject=f"{settings.APP_BRAND_NAME} Password Reset",
                message=(
                    f"Use these credentials on the password reset confirmation page:\n"
                    f"UID: {uid}\nToken: {token}\n"
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
            record_audit_log(
                actor=user,
                action="PASSWORD_RESET_REQUESTED",
                target_type="User",
                target_id=user.id,
                request=request,
            )
        # Always return generic 200 to prevent account enumeration
        return Response(
            {"detail": "If an account exists for that email, password reset instructions have been dispatched."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        record_audit_log(
            actor=user,
            action="PASSWORD_RESET_COMPLETED",
            target_type="User",
            target_id=user.id,
            request=request,
        )
        return Response({"detail": "Password has been reset successfully."}, status=status.HTTP_200_OK)


class AccountDeleteRequestView(APIView):
    permission_classes = [IsActiveAccount]

    @transaction.atomic
    def post(self, request):
        serializer = AccountDeleteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["password"]):
            return Response(
                {"error": {"code": "invalid_password", "message": "Password verification failed."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        user.deletion_requested_at = timezone.now()
        user.account_status = User.AccountStatus.DEACTIVATED
        user.is_active = False
        user.save(update_fields=["deletion_requested_at", "account_status", "is_active", "updated_at"])

        if hasattr(user, "matrimonial_profile"):
            user.matrimonial_profile.is_published = False
            user.matrimonial_profile.profile_visibility = MatrimonialProfile.ProfileVisibility.HIDDEN
            user.matrimonial_profile.save(update_fields=["is_published", "profile_visibility", "updated_at"])

        cookie_token = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if cookie_token:
            try:
                RefreshToken(cookie_token).blacklist()
            except TokenError:
                pass

        record_audit_log(
            actor=user,
            action="ACCOUNT_DEACTIVATION_REQUESTED",
            target_type="User",
            target_id=user.id,
            request=request,
        )
        response = Response({"detail": "Your account has been deactivated and scheduled for deletion."})
        _clear_refresh_cookie(response)
        return response


def _first_error(errors) -> str:
    if isinstance(errors, dict):
        for value in errors.values():
            if isinstance(value, list) and value:
                return str(value[0])
            if isinstance(value, str):
                return value
    return "Authentication failed."
