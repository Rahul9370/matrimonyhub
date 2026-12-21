from datetime import date

from django.db.models import Q
from django.utils import timezone

from interactions.models import BlockedProfile
from preferences.models import PartnerPreference
from profiles.models import MatrimonialProfile
from profiles.services import can_view_profile

COMPATIBILITY_WEIGHTS = {
    "age": 25,
    "location": 20,
    "education": 15,
    "occupation": 15,
    "height": 10,
    "diet": 10,
    "community": 5,
}

MATCH_DISCLAIMER = (
    "Compatibility scores reflect alignment with your stated partner preferences only. "
    "They are not scientifically validated predictions and do not guarantee marriage compatibility."
)


def compute_compatibility(
    preference: PartnerPreference | None,
    target_profile: MatrimonialProfile,
) -> tuple[float, list[str]]:
    if preference is None:
        return 0.0, ["Complete your partner preferences to see personalized compatibility reasons."]

    total_weight = 0.0
    earned_weight = 0.0
    reasons: list[str] = []

    # 1. Age range
    target_age = target_profile.user.age
    w_age = COMPATIBILITY_WEIGHTS["age"]
    total_weight += w_age
    if preference.min_age <= target_age <= preference.max_age:
        earned_weight += w_age
        reasons.append(f"Age {target_age} fits your preferred {preference.min_age}-{preference.max_age} range")
    elif abs(target_age - preference.min_age) <= 2 or abs(target_age - preference.max_age) <= 2:
        earned_weight += w_age * 0.5

    # 2. Location
    pref_locs = [loc.strip().lower() for loc in (preference.preferred_locations or []) if str(loc).strip()]
    profile_loc_tokens = [
        token.strip().lower()
        for token in [target_profile.city, target_profile.state, target_profile.country]
        if token and token.strip()
    ]
    if pref_locs and profile_loc_tokens:
        w_loc = COMPATIBILITY_WEIGHTS["location"]
        total_weight += w_loc
        if any(loc in tok or tok in loc for loc in pref_locs for tok in profile_loc_tokens):
            earned_weight += w_loc
            reasons.append(f"Location ({target_profile.city or target_profile.state}) matches your preferences")

    # 3. Education
    pref_edus = [e.strip().lower() for e in (preference.preferred_educations or []) if str(e).strip()]
    if pref_edus and target_profile.highest_education:
        w_edu = COMPATIBILITY_WEIGHTS["education"]
        total_weight += w_edu
        edu_val = target_profile.highest_education.lower()
        if any(pe in edu_val or edu_val in pe for pe in pref_edus):
            earned_weight += w_edu
            reasons.append(f"Education ({target_profile.highest_education}) aligns with your criteria")

    # 4. Occupation
    pref_occs = [o.strip().lower() for o in (preference.preferred_occupations or []) if str(o).strip()]
    if pref_occs and target_profile.occupation:
        w_occ = COMPATIBILITY_WEIGHTS["occupation"]
        total_weight += w_occ
        occ_val = target_profile.occupation.lower()
        if any(po in occ_val or occ_val in po for po in pref_occs):
            earned_weight += w_occ
            reasons.append(f"Profession ({target_profile.occupation}) aligns with your criteria")

    # 5. Height
    if target_profile.height_cm:
        w_h = COMPATIBILITY_WEIGHTS["height"]
        total_weight += w_h
        if preference.min_height_cm <= target_profile.height_cm <= preference.max_height_cm:
            earned_weight += w_h
            reasons.append(f"Height ({target_profile.height_cm} cm) fits your preferred range")
        elif abs(target_profile.height_cm - preference.min_height_cm) <= 5 or abs(
            target_profile.height_cm - preference.max_height_cm
        ) <= 5:
            earned_weight += w_h * 0.5

    # 6. Diet / Lifestyle
    pref_diets = [d.strip().upper() for d in (preference.preferred_diets or []) if str(d).strip()]
    if pref_diets and target_profile.diet:
        w_diet = COMPATIBILITY_WEIGHTS["diet"]
        total_weight += w_diet
        if target_profile.diet.upper() in pref_diets:
            earned_weight += w_diet
            reasons.append(f"Dietary preference ({target_profile.get_diet_display()}) matches")

    # 7. Optional consent-based community/religion (never uses undisclosed private fields)
    pref_religions = [r.strip().lower() for r in (preference.preferred_religions or []) if str(r).strip()]
    pref_communities = [c.strip().lower() for c in (preference.preferred_communities or []) if str(c).strip()]
    if target_profile.show_community_details and (pref_religions or pref_communities):
        w_comm = COMPATIBILITY_WEIGHTS["community"]
        total_weight += w_comm
        rel_match = not pref_religions or (target_profile.religion.lower() in pref_religions)
        comm_match = not pref_communities or (target_profile.community.lower() in pref_communities)
        if rel_match and comm_match:
            earned_weight += w_comm
            reasons.append("Optional community/religion preference matches")

    if total_weight == 0:
        return 0.0, reasons

    score = round((earned_weight / total_weight) * 100, 1)
    if not reasons:
        reasons.append("Active verified member profile matching general criteria")
    return score, reasons


def dob_cutoff_for_age(age: int, reference_date: date | None = None) -> date:
    today = reference_date or timezone.localdate()
    try:
        return today.replace(year=today.year - age)
    except ValueError:
        return today.replace(month=2, day=28, year=today.year - age)


def eligible_profiles_queryset(viewer):
    blocked_ids = set(
        BlockedProfile.objects.filter(blocker=viewer).values_list("blocked_user_id", flat=True)
    ) | set(
        BlockedProfile.objects.filter(blocked_user=viewer).values_list("blocker_id", flat=True)
    )

    qs = (
        MatrimonialProfile.objects.select_related("user")
        .prefetch_related("photos")
        .filter(
            is_published=True,
            moderation_status=MatrimonialProfile.ModerationStatus.APPROVED,
            user__is_active=True,
            user__account_status="ACTIVE",
        )
        .exclude(user=viewer)
        .exclude(profile_visibility=MatrimonialProfile.ProfileVisibility.HIDDEN)
    )
    if blocked_ids:
        qs = qs.exclude(user_id__in=blocked_ids)
    return qs


def filter_viewable_profiles(viewer, queryset):
    return [profile for profile in queryset if can_view_profile(viewer, profile)]
