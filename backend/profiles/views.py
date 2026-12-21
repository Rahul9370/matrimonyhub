import mimetypes

from django.db import transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from administration.services import record_audit_log
from config.permissions import IsActiveAccount
from observability.metrics import record_profile_event, record_security_event
from profiles.models import MatrimonialProfile, ProfilePhoto, ProfileView
from profiles.serializers import (
    MyProfileSerializer,
    ProfileDetailSerializer,
    ProfilePhotoSerializer,
    PublicProfileCardSerializer,
)
from profiles.services import can_view_photo, can_view_profile, sanitize_and_reencode_image


class MyProfileView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        profile, _ = MatrimonialProfile.objects.get_or_create(user=request.user)
        return Response(MyProfileSerializer(profile, context={"request": request}).data)

    def patch(self, request):
        profile, _ = MatrimonialProfile.objects.get_or_create(user=request.user)
        was_published = profile.is_published
        serializer = MyProfileSerializer(profile, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        record_profile_event("published" if (not was_published and updated.is_published) else "updated")
        record_audit_log(
            actor=request.user,
            action="PROFILE_UPDATED",
            target_type="MatrimonialProfile",
            target_id=updated.id,
            metadata={"is_published": updated.is_published},
            request=request,
        )
        return Response(MyProfileSerializer(updated, context={"request": request}).data)

    def put(self, request):
        return self.patch(request)


class ProfilePhotoUploadView(APIView):
    permission_classes = [IsActiveAccount]
    parser_classes = [MultiPartParser, FormParser]

    @transaction.atomic
    def post(self, request):
        profile, _ = MatrimonialProfile.objects.get_or_create(user=request.user)
        if profile.photos.count() >= 5:
            return Response(
                {"error": {"code": "photo_limit", "message": "Maximum 5 photos allowed per profile."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        uploaded = request.FILES.get("image")
        try:
            clean_file = sanitize_and_reencode_image(uploaded)
        except Exception:
            record_security_event("invalid_upload", "/api/v1/profiles/photos/")
            raise
        is_primary = str(request.data.get("is_primary", "")).lower() in {"1", "true", "yes"}
        if not profile.photos.exists():
            is_primary = True
        elif is_primary:
            profile.photos.update(is_primary=False)

        photo = ProfilePhoto.objects.create(
            profile=profile,
            image=clean_file,
            is_primary=is_primary,
            moderation_status=ProfilePhoto.ModerationStatus.APPROVED,
        )
        record_profile_event("photo_uploaded")
        record_audit_log(
            actor=request.user,
            action="PROFILE_PHOTO_UPLOADED",
            target_type="ProfilePhoto",
            target_id=photo.id,
            request=request,
        )
        return Response(ProfilePhotoSerializer(photo).data, status=status.HTTP_201_CREATED)


class ProfilePhotoDetailView(APIView):
    permission_classes = [IsActiveAccount]

    def patch(self, request, photo_id):
        photo = get_object_or_404(ProfilePhoto, id=photo_id, profile__user=request.user)
        ProfilePhoto.objects.filter(profile=photo.profile).update(is_primary=False)
        photo.is_primary = True
        photo.save(update_fields=["is_primary"])
        return Response(ProfilePhotoSerializer(photo).data)

    def delete(self, request, photo_id):
        photo = get_object_or_404(ProfilePhoto, id=photo_id, profile__user=request.user)
        was_primary = photo.is_primary
        profile = photo.profile
        if photo.image:
            photo.image.delete(save=False)
        photo.delete()
        if was_primary:
            next_photo = profile.photos.first()
            if next_photo:
                next_photo.is_primary = True
                next_photo.save(update_fields=["is_primary"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProfilePhotoImageView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, photo_id):
        photo = get_object_or_404(
            ProfilePhoto.objects.select_related("profile", "profile__user"),
            id=photo_id,
        )
        if not can_view_photo(request.user, photo):
            return Response(
                {"error": {"code": "forbidden", "message": "You do not have permission to view this photograph."}},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not photo.image or not photo.image.storage.exists(photo.image.name):
            raise Http404("Photograph not found.")

        content_type, _ = mimetypes.guess_type(photo.image.name)
        response = FileResponse(
            photo.image.open("rb"),
            content_type=content_type or "application/octet-stream",
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, max-age=300"
        return response


class ProfileDetailView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request, profile_id):
        profile = get_object_or_404(
            MatrimonialProfile.objects.select_related("user", "user__partner_preference").prefetch_related("photos"),
            id=profile_id,
        )
        if not can_view_profile(request.user, profile):
            return Response(
                {"error": {"code": "forbidden", "message": "This profile is private or unavailable."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.user.id != profile.user_id:
            ProfileView.objects.update_or_create(viewer=request.user, viewed_profile=profile)

        return Response(ProfileDetailSerializer(profile, context={"request": request}).data)


class FeaturedProfilesView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        profiles = (
            MatrimonialProfile.objects.select_related("user")
            .prefetch_related("photos")
            .filter(
                is_published=True,
                moderation_status=MatrimonialProfile.ModerationStatus.APPROVED,
                profile_visibility=MatrimonialProfile.ProfileVisibility.REGISTERED_USERS,
                user__is_active=True,
                user__account_status="ACTIVE",
            )
            .order_by("-updated_at")[:6]
        )
        return Response(
            PublicProfileCardSerializer(profiles, many=True, context={"request": request}).data
        )


class RecentlyViewedProfilesView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        views = (
            ProfileView.objects.filter(viewer=request.user)
            .select_related("viewed_profile", "viewed_profile__user")
            .prefetch_related("viewed_profile__photos")[:8]
        )
        profiles = [
            v.viewed_profile
            for v in views
            if can_view_profile(request.user, v.viewed_profile)
        ]
        return Response(
            PublicProfileCardSerializer(profiles, many=True, context={"request": request}).data
        )
