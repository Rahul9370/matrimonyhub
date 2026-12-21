from rest_framework import serializers

from interactions.models import BlockedProfile, Interest, ShortlistedProfile
from profiles.models import MatrimonialProfile, ProfilePhoto
from profiles.services import can_view_photo, has_accepted_interest, is_blocked_between


class ProfilePhotoSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProfilePhoto
        fields = ["id", "is_primary", "moderation_status", "image_url", "created_at"]
        read_only_fields = fields

    def get_image_url(self, obj):
        return f"/api/v1/profiles/photos/{obj.id}/image/"


class MyProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    gender = serializers.CharField(source="user.gender", read_only=True)
    age = serializers.IntegerField(source="user.age", read_only=True)
    profile_for = serializers.CharField(source="user.profile_for", read_only=True)
    meets_marriageable_age = serializers.BooleanField(source="user.meets_marriageable_age", read_only=True)
    minimum_marriageable_age = serializers.IntegerField(source="user.minimum_marriageable_age", read_only=True)
    completion_percentage = serializers.IntegerField(read_only=True)
    photos = ProfilePhotoSerializer(many=True, read_only=True)

    class Meta:
        model = MatrimonialProfile
        fields = [
            "id",
            "full_name",
            "gender",
            "age",
            "profile_for",
            "meets_marriageable_age",
            "minimum_marriageable_age",
            "completion_percentage",
            "headline",
            "about_me",
            "marital_status",
            "height_cm",
            "mother_tongue",
            "religion",
            "community",
            "show_community_details",
            "highest_education",
            "education_details",
            "occupation",
            "employer_name",
            "annual_income_range",
            "family_type",
            "father_occupation",
            "mother_occupation",
            "siblings_count",
            "family_values",
            "family_location",
            "city",
            "state",
            "country",
            "diet",
            "smoking",
            "drinking",
            "hobbies",
            "horoscope_enabled",
            "rashi",
            "nakshatra",
            "birth_time",
            "birth_place",
            "profile_visibility",
            "photo_visibility",
            "contact_visibility",
            "moderation_status",
            "moderation_notes",
            "is_published",
            "photos",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "moderation_status",
            "moderation_notes",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        instance = self.instance
        is_published = attrs.get("is_published", instance.is_published if instance else False)
        if is_published and instance:
            user = instance.user
            if not user.meets_marriageable_age():
                raise serializers.ValidationError(
                    {
                        "is_published": (
                            f"Cannot publish profile until registrant meets minimum marriageable age "
                            f"({user.minimum_marriageable_age()} years)."
                        )
                    }
                )
            city = attrs.get("city", instance.city)
            education = attrs.get("highest_education", instance.highest_education)
            occupation = attrs.get("occupation", instance.occupation)
            if not city or not education or not occupation:
                raise serializers.ValidationError(
                    {
                        "is_published": (
                            "Please complete city, highest education, and occupation before publishing your profile."
                        )
                    }
                )
        return attrs

    def update(self, instance, validated_data):
        was_published = instance.is_published
        updated = super().update(instance, validated_data)
        # Auto-approve newly published adult profiles unless previously rejected by admin
        if not was_published and updated.is_published and updated.moderation_status == MatrimonialProfile.ModerationStatus.PENDING:
            updated.moderation_status = MatrimonialProfile.ModerationStatus.APPROVED
            updated.save(update_fields=["moderation_status", "updated_at"])
        return updated


class PublicProfileCardSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    gender = serializers.CharField(source="user.gender", read_only=True)
    age = serializers.IntegerField(source="user.age", read_only=True)
    profile_for = serializers.CharField(source="user.profile_for", read_only=True)
    primary_photo_url = serializers.SerializerMethodField()
    religion = serializers.SerializerMethodField()
    community = serializers.SerializerMethodField()
    compatibility_score = serializers.FloatField(required=False, default=None)
    match_reasons = serializers.ListField(child=serializers.CharField(), required=False, default=list)

    class Meta:
        model = MatrimonialProfile
        fields = [
            "id",
            "full_name",
            "gender",
            "age",
            "profile_for",
            "headline",
            "marital_status",
            "height_cm",
            "mother_tongue",
            "religion",
            "community",
            "highest_education",
            "occupation",
            "city",
            "state",
            "country",
            "diet",
            "primary_photo_url",
            "compatibility_score",
            "match_reasons",
        ]

    def get_primary_photo_url(self, obj):
        request = self.context.get("request")
        viewer = request.user if request else None
        for photo in obj.photos.all():
            if can_view_photo(viewer, photo):
                return f"/api/v1/profiles/photos/{photo.id}/image/"
        return None

    def get_religion(self, obj):
        return obj.religion if obj.show_community_details else None

    def get_community(self, obj):
        return obj.community if obj.show_community_details else None


class ProfileDetailSerializer(serializers.ModelSerializer):
    user_id = serializers.UUIDField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    gender = serializers.CharField(source="user.gender", read_only=True)
    age = serializers.IntegerField(source="user.age", read_only=True)
    profile_for = serializers.CharField(source="user.profile_for", read_only=True)
    photos = serializers.SerializerMethodField()
    religion = serializers.SerializerMethodField()
    community = serializers.SerializerMethodField()
    horoscope = serializers.SerializerMethodField()
    contact_details = serializers.SerializerMethodField()
    interaction_state = serializers.SerializerMethodField()
    partner_preferences = serializers.SerializerMethodField()

    class Meta:
        model = MatrimonialProfile
        fields = [
            "id",
            "user_id",
            "full_name",
            "gender",
            "age",
            "profile_for",
            "headline",
            "about_me",
            "marital_status",
            "height_cm",
            "mother_tongue",
            "religion",
            "community",
            "show_community_details",
            "highest_education",
            "education_details",
            "occupation",
            "employer_name",
            "annual_income_range",
            "family_type",
            "father_occupation",
            "mother_occupation",
            "siblings_count",
            "family_values",
            "family_location",
            "city",
            "state",
            "country",
            "diet",
            "smoking",
            "drinking",
            "hobbies",
            "horoscope",
            "photos",
            "contact_details",
            "partner_preferences",
            "interaction_state",
            "photo_visibility",
            "contact_visibility",
            "profile_visibility",
        ]

    def _viewer(self):
        request = self.context.get("request")
        return request.user if request else None

    def _is_owner_or_admin(self, obj) -> bool:
        viewer = self._viewer()
        return bool(
            viewer
            and viewer.is_authenticated
            and (viewer.id == obj.user_id or getattr(viewer, "role", "USER") == "ADMIN")
        )

    def get_photos(self, obj):
        viewer = self._viewer()
        allowed = [photo for photo in obj.photos.all() if can_view_photo(viewer, photo)]
        return ProfilePhotoSerializer(allowed, many=True).data

    def get_religion(self, obj):
        if obj.show_community_details or self._is_owner_or_admin(obj):
            return obj.religion or None
        return None

    def get_community(self, obj):
        if obj.show_community_details or self._is_owner_or_admin(obj):
            return obj.community or None
        return None

    def get_horoscope(self, obj):
        if not obj.horoscope_enabled:
            return None
        return {
            "rashi": obj.rashi,
            "nakshatra": obj.nakshatra,
            "birth_time": obj.birth_time,
            "birth_place": obj.birth_place,
        }

    def get_contact_details(self, obj):
        viewer = self._viewer()
        if self._is_owner_or_admin(obj):
            return {
                "visible": True,
                "email": obj.user.email,
                "mobile_number": obj.user.mobile_number,
            }
        if (
            obj.contact_visibility == MatrimonialProfile.ContactVisibility.ACCEPTED_INTERESTS
            and viewer
            and viewer.is_authenticated
            and not is_blocked_between(viewer, obj.user)
            and has_accepted_interest(viewer, obj.user)
        ):
            return {
                "visible": True,
                "email": obj.user.email,
                "mobile_number": obj.user.mobile_number,
            }
        return {
            "visible": False,
            "reason": "Contact details are shared only after mutual interest acceptance when permitted by privacy settings.",
        }

    def get_partner_preferences(self, obj):
        pref = getattr(obj.user, "partner_preference", None)
        if not pref:
            return None
        return {
            "min_age": pref.min_age,
            "max_age": pref.max_age,
            "min_height_cm": pref.min_height_cm,
            "max_height_cm": pref.max_height_cm,
            "preferred_locations": pref.preferred_locations,
            "preferred_educations": pref.preferred_educations,
            "preferred_occupations": pref.preferred_occupations,
            "preferred_diets": pref.preferred_diets,
        }

    def get_interaction_state(self, obj):
        viewer = self._viewer()
        if not viewer or not viewer.is_authenticated or viewer.id == obj.user_id:
            return None
        sent = Interest.objects.filter(sender=viewer, receiver=obj.user).first()
        received = Interest.objects.filter(sender=obj.user, receiver=viewer).first()
        interest = sent or received
        is_shortlisted = ShortlistedProfile.objects.filter(user=viewer, target_profile=obj).exists()
        is_blocked = BlockedProfile.objects.filter(blocker=viewer, blocked_user=obj.user).exists()
        can_message = bool(interest and interest.status == Interest.Status.ACCEPTED and not is_blocked_between(viewer, obj.user))
        return {
            "interest_id": str(interest.id) if interest else None,
            "interest_status": interest.status if interest else None,
            "interest_direction": "SENT" if sent else ("RECEIVED" if received else None),
            "is_shortlisted": is_shortlisted,
            "is_blocked": is_blocked,
            "can_message": can_message,
        }
