import io
from datetime import date

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from interactions.models import Interest
from profiles.models import MatrimonialProfile, ProfilePhoto


@pytest.fixture(autouse=True)
def _isolated_media_root(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    settings.PRIVATE_MEDIA_ROOT = tmp_path
    storage = ProfilePhoto._meta.get_field("image").storage
    storage._clear_cached_properties("MEDIA_ROOT")
    yield
    storage._clear_cached_properties("MEDIA_ROOT")


def _make_png_upload(name: str = "portrait.png") -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new("RGB", (120, 120), color=(122, 30, 58)).save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user_factory(db):
    def create_user(
        *,
        email: str,
        mobile: str,
        full_name: str,
        dob: date = date(1996, 6, 15),
        gender: str = "MALE",
        role: str = "USER",
        publish: bool = True,
        city: str = "Pune",
    ):
        user = User.objects.create_user(
            email=email,
            mobile_number=mobile,
            password="StrongDemoPass!2026",
            full_name=full_name,
            date_of_birth=dob,
            gender=gender,
            role=role,
            is_staff=(role == "ADMIN"),
        )
        profile = MatrimonialProfile.objects.create(
            user=user,
            headline=f"{full_name} profile",
            city=city,
            state="Maharashtra",
            highest_education="M.Tech",
            occupation="Engineer",
            is_published=publish,
            moderation_status=(
                MatrimonialProfile.ModerationStatus.APPROVED
                if publish
                else MatrimonialProfile.ModerationStatus.PENDING
            ),
        )
        return user, profile

    return create_user


@pytest.mark.django_db
@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_AUTHENTICATION_CLASSES": (
            "rest_framework_simplejwt.authentication.JWTAuthentication",
        ),
        "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
        "DEFAULT_THROTTLE_CLASSES": (),
        "DEFAULT_THROTTLE_RATES": {
            "anon": "1000/minute",
            "user": "1000/minute",
            "login": "1000/minute",
            "register": "1000/minute",
            "password_reset": "1000/minute",
            "interest": "1000/minute",
            "message": "1000/minute",
            "report": "1000/minute",
        },
        "EXCEPTION_HANDLER": "config.exceptions.custom_exception_handler",
    }
)
def test_underage_registration_rejected(api_client):
    res = api_client.post(
        "/api/v1/auth/register/",
        {
            "full_name": "Young Person",
            "email": "minor@matrimonyhub.example",
            "mobile_number": "9800000099",
            "password": "StrongDemoPass!2026",
            "date_of_birth": "2014-05-10",
            "gender": "FEMALE",
            "profile_for": "SELF",
            "terms_accepted": True,
        },
        format="json",
    )
    assert res.status_code == 400


@pytest.mark.django_db
@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_AUTHENTICATION_CLASSES": (
            "rest_framework_simplejwt.authentication.JWTAuthentication",
        ),
        "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
        "DEFAULT_THROTTLE_CLASSES": (),
        "DEFAULT_THROTTLE_RATES": {
            "anon": "1000/minute",
            "user": "1000/minute",
            "login": "1000/minute",
            "register": "1000/minute",
            "password_reset": "1000/minute",
            "interest": "1000/minute",
            "message": "1000/minute",
            "report": "1000/minute",
        },
        "EXCEPTION_HANDLER": "config.exceptions.custom_exception_handler",
    }
)
def test_valid_registration_and_login_flow(api_client):
    reg = api_client.post(
        "/api/v1/auth/register/",
        {
            "full_name": "Ananya Deshpande",
            "email": "ananya.reg@matrimonyhub.example",
            "mobile_number": "9811112299",
            "password": "LotusGarden#2026!",
            "date_of_birth": "1997-08-12",
            "gender": "FEMALE",
            "profile_for": "SELF",
            "terms_accepted": True,
        },
        format="json",
    )
    assert reg.status_code == 201
    assert "access_token" in reg.data
    assert reg.data["user"]["email"] == "ananya.reg@matrimonyhub.example"
    assert reg.data["user"]["meets_marriageable_age"] is True

    login = api_client.post(
        "/api/v1/auth/login/",
        {"identifier": "9811112299", "password": "LotusGarden#2026!"},
        format="json",
    )
    assert login.status_code == 200
    assert "access_token" in login.data

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access_token']}")
    me = api_client.get("/api/v1/auth/me/")
    assert me.status_code == 200
    assert me.data["full_name"] == "Ananya Deshpande"


@pytest.mark.django_db
@pytest.mark.security
def test_private_photo_and_contact_gating(api_client, user_factory):
    alice, alice_prof = user_factory(
        email="alice.sec@matrimonyhub.example",
        mobile="+919800000001",
        full_name="Alice Kulkarni",
        gender="FEMALE",
    )
    alice_prof.photo_visibility = MatrimonialProfile.PhotoVisibility.ACCEPTED_INTERESTS
    alice_prof.contact_visibility = MatrimonialProfile.ContactVisibility.ACCEPTED_INTERESTS
    alice_prof.save()

    bob, _ = user_factory(
        email="bob.sec@matrimonyhub.example",
        mobile="+919800000002",
        full_name="Bob Deshmukh",
        gender="MALE",
    )

    # Alice uploads photo
    api_client.force_authenticate(user=alice)
    up = api_client.post(
        "/api/v1/profiles/photos/",
        {"image": _make_png_upload(), "is_primary": "true"},
        format="multipart",
    )
    assert up.status_code == 201
    photo_id = up.data["id"]

    # Unauthenticated visitor must be blocked from photo image endpoint
    api_client.force_authenticate(user=None)
    anon_photo = api_client.get(f"/api/v1/profiles/photos/{photo_id}/image/")
    assert anon_photo.status_code == 403

    # Bob before accepted interest cannot see Alice's photo or contact details
    api_client.force_authenticate(user=bob)
    bob_photo = api_client.get(f"/api/v1/profiles/photos/{photo_id}/image/")
    assert bob_photo.status_code == 403

    detail_before = api_client.get(f"/api/v1/profiles/{alice_prof.id}/")
    assert detail_before.status_code == 200
    assert detail_before.data["contact_details"]["visible"] is False
    assert detail_before.data["photos"] == []

    # Bob cannot open messaging before interest acceptance
    msg_before = api_client.post(f"/api/v1/messaging/conversations/with/{alice.id}/", {})
    assert msg_before.status_code == 403

    # Bob sends interest -> Alice accepts
    sent = api_client.post(
        "/api/v1/interactions/interests/",
        {"target_profile_id": str(alice_prof.id), "message": "Hello"},
        format="json",
    )
    assert sent.status_code == 201
    interest_id = sent.data["id"]

    api_client.force_authenticate(user=alice)
    accepted = api_client.post(
        f"/api/v1/interactions/interests/{interest_id}/respond/",
        {"action": "accept"},
        format="json",
    )
    assert accepted.status_code == 200
    assert accepted.data["status"] == Interest.Status.ACCEPTED

    # Now Bob CAN view photo, contact details, and message Alice
    api_client.force_authenticate(user=bob)
    bob_photo_after = api_client.get(f"/api/v1/profiles/photos/{photo_id}/image/")
    assert bob_photo_after.status_code == 200

    detail_after = api_client.get(f"/api/v1/profiles/{alice_prof.id}/")
    assert detail_after.status_code == 200
    assert detail_after.data["contact_details"]["visible"] is True
    assert detail_after.data["contact_details"]["email"] == alice.email

    conv_after = api_client.post(f"/api/v1/messaging/conversations/with/{alice.id}/", {})
    assert conv_after.status_code == 200

    # Blocking revokes messaging and profile access immediately
    block_res = api_client.post(
        "/api/v1/interactions/blocks/",
        {"target_profile_id": str(alice_prof.id), "reason": "Test block"},
        format="json",
    )
    assert block_res.status_code in (200, 201)

    detail_blocked = api_client.get(f"/api/v1/profiles/{alice_prof.id}/")
    assert detail_blocked.status_code == 403

    msg_blocked = api_client.post(
        f"/api/v1/messaging/conversations/{conv_after.data['id']}/messages/",
        {"body": "Should fail"},
        format="json",
    )
    assert msg_blocked.status_code == 403


@pytest.mark.django_db
@pytest.mark.security
def test_admin_endpoints_restricted_from_standard_users(api_client, user_factory):
    regular, _ = user_factory(
        email="regular.rbac@matrimonyhub.example",
        mobile="+919800000010",
        full_name="Regular Member",
        role="USER",
    )
    admin, _ = user_factory(
        email="admin.rbac@matrimonyhub.example",
        mobile="+919800000011",
        full_name="Platform Moderator",
        role="ADMIN",
    )

    api_client.force_authenticate(user=regular)
    for path in [
        "/api/v1/admin/stats/",
        "/api/v1/admin/users/",
        "/api/v1/admin/profiles/",
        "/api/v1/admin/reports/",
        "/api/v1/admin/audit-logs/",
    ]:
        res = api_client.get(path)
        assert res.status_code == 403

    api_client.force_authenticate(user=admin)
    admin_res = api_client.get("/api/v1/admin/stats/")
    assert admin_res.status_code == 200
    assert "total_users" in admin_res.data


@pytest.mark.django_db
@pytest.mark.security
def test_invalid_image_upload_rejected(api_client, user_factory):
    user, _ = user_factory(
        email="upload.sec@matrimonyhub.example",
        mobile="+919800000012",
        full_name="Upload Tester",
    )
    api_client.force_authenticate(user=user)
    bad_file = SimpleUploadedFile("fake.png", b"not-an-image-payload", content_type="image/png")
    res = api_client.post("/api/v1/profiles/photos/", {"image": bad_file}, format="multipart")
    assert res.status_code == 400
