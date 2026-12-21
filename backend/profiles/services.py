import io
import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.db.models import Q
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

from interactions.models import BlockedProfile, Interest
from profiles.models import MatrimonialProfile, ProfilePhoto

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def is_blocked_between(user_a, user_b) -> bool:
    if not user_a or not getattr(user_a, "is_authenticated", False) or not user_b:
        return False
    if user_a.id == user_b.id:
        return False
    return BlockedProfile.objects.filter(
        Q(blocker=user_a, blocked_user=user_b) | Q(blocker=user_b, blocked_user=user_a)
    ).exists()


def has_accepted_interest(user_a, user_b) -> bool:
    if not user_a or not getattr(user_a, "is_authenticated", False) or not user_b:
        return False
    return Interest.objects.filter(
        status=Interest.Status.ACCEPTED,
    ).filter(
        Q(sender=user_a, receiver=user_b) | Q(sender=user_b, receiver=user_a)
    ).exists()


def can_view_profile(viewer, profile: MatrimonialProfile) -> bool:
    is_auth = bool(viewer and getattr(viewer, "is_authenticated", False))
    if is_auth and (viewer.id == profile.user_id or getattr(viewer, "role", "USER") == "ADMIN"):
        return True

    if not profile.is_published or profile.moderation_status != MatrimonialProfile.ModerationStatus.APPROVED:
        return False
    if not profile.user.is_active or profile.user.account_status != "ACTIVE":
        return False
    if profile.profile_visibility == MatrimonialProfile.ProfileVisibility.HIDDEN:
        return False
    if not is_auth:
        return False
    if is_blocked_between(viewer, profile.user):
        return False
    if profile.profile_visibility == MatrimonialProfile.ProfileVisibility.MATCHES_ONLY:
        if has_accepted_interest(viewer, profile.user):
            return True
        if Interest.objects.filter(
            Q(sender=viewer, receiver=profile.user) | Q(sender=profile.user, receiver=viewer)
        ).exists():
            return True
        # Matches opposite preference or mutual compatibility baseline
        viewer_pref = getattr(viewer, "partner_preference", None)
        if viewer_pref:
            age = profile.user.age
            if viewer_pref.min_age <= age <= viewer_pref.max_age:
                return True
        return False
    return True


def can_view_photo(viewer, photo: ProfilePhoto) -> bool:
    profile = photo.profile
    is_auth = bool(viewer and getattr(viewer, "is_authenticated", False))
    if is_auth and (viewer.id == profile.user_id or getattr(viewer, "role", "USER") == "ADMIN"):
        return True

    if photo.moderation_status != ProfilePhoto.ModerationStatus.APPROVED:
        return False
    if not profile.is_published or profile.moderation_status != MatrimonialProfile.ModerationStatus.APPROVED:
        return False
    if not profile.user.is_active or profile.user.account_status != "ACTIVE":
        return False
    if is_auth and is_blocked_between(viewer, profile.user):
        return False

    if profile.photo_visibility == MatrimonialProfile.PhotoVisibility.HIDDEN:
        return False
    if profile.photo_visibility == MatrimonialProfile.PhotoVisibility.ACCEPTED_INTERESTS:
        return is_auth and has_accepted_interest(viewer, profile.user)
    return is_auth


def sanitize_and_reencode_image(uploaded_file) -> ContentFile:
    if uploaded_file is None:
        raise ValidationError({"image": "Please provide an image file."})

    if uploaded_file.size > settings.MAX_UPLOAD_IMAGE_BYTES:
        raise ValidationError(
            {"image": f"Image size must not exceed {settings.MAX_UPLOAD_IMAGE_MB} MB."}
        )

    ext = Path(uploaded_file.name or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError({"image": "Allowed image formats are JPG, JPEG, PNG, and WEBP."})

    try:
        raw_bytes = uploaded_file.read()
        verify_img = Image.open(io.BytesIO(raw_bytes))
        verify_img.verify()

        img = Image.open(io.BytesIO(raw_bytes))
        img = ImageOps.exif_transpose(img)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError({"image": "Uploaded file is not a valid or supported image."}) from exc

    # Normalize dimensions to avoid decompression bombs or oversized payloads
    img.thumbnail((1200, 1200))
    output = io.BytesIO()
    if ext in {".jpg", ".jpeg"}:
        if img.mode not in {"RGB", "L"}:
            img = img.convert("RGB")
        img.save(output, format="JPEG", quality=86, optimize=True)
        safe_ext = ".jpg"
    elif ext == ".png":
        if img.mode not in {"RGB", "RGBA", "L"}:
            img = img.convert("RGBA")
        img.save(output, format="PNG", optimize=True)
        safe_ext = ".png"
    else:
        if img.mode not in {"RGB", "RGBA"}:
            img = img.convert("RGB")
        img.save(output, format="WEBP", quality=86)
        safe_ext = ".webp"

    output.seek(0)
    safe_name = f"{uuid.uuid4().hex}{safe_ext}"
    return ContentFile(output.read(), name=safe_name)
