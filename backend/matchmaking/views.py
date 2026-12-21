from django.db.models import Q
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsActiveAccount
from matchmaking.services import (
    COMPATIBILITY_WEIGHTS,
    MATCH_DISCLAIMER,
    compute_compatibility,
    dob_cutoff_for_age,
    eligible_profiles_queryset,
    filter_viewable_profiles,
)
from observability.metrics import record_search_event
from preferences.models import PartnerPreference
from profiles.serializers import PublicProfileCardSerializer


class MatchSearchPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 24


class RecommendedMatchesView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        record_search_event("recommended")
        preference, _ = PartnerPreference.objects.get_or_create(user=request.user)
        qs = eligible_profiles_queryset(request.user)

        # Gentle default complementary match filter unless user gender is OTHER
        if request.user.gender == "MALE":
            qs = qs.filter(user__gender="FEMALE")
        elif request.user.gender == "FEMALE":
            qs = qs.filter(user__gender="MALE")

        profiles = filter_viewable_profiles(request.user, qs)
        scored = []
        for profile in profiles:
            score, reasons = compute_compatibility(preference, profile)
            profile.compatibility_score = score
            profile.match_reasons = reasons
            scored.append(profile)

        scored.sort(key=lambda p: (p.compatibility_score, p.updated_at), reverse=True)
        paginator = MatchSearchPagination()
        page = paginator.paginate_queryset(scored, request)
        serialized = PublicProfileCardSerializer(page, many=True, context={"request": request}).data
        return Response(
            {
                "count": len(scored),
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "formula": "Compatibility Score = (Weighted preference matches / Total applicable preference weight) * 100",
                "weights": COMPATIBILITY_WEIGHTS,
                "disclaimer": MATCH_DISCLAIMER,
                "results": serialized,
            }
        )


class SearchProfilesView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        record_search_event("search")
        qs = eligible_profiles_queryset(request.user)
        params = request.query_params

        keyword = params.get("q", "").strip()
        if keyword:
            qs = qs.filter(
                Q(user__full_name__icontains=keyword)
                | Q(headline__icontains=keyword)
                | Q(occupation__icontains=keyword)
                | Q(highest_education__icontains=keyword)
                | Q(city__icontains=keyword)
                | Q(state__icontains=keyword)
            )

        gender = params.get("gender", "").strip().upper()
        if gender in {"MALE", "FEMALE", "OTHER"}:
            qs = qs.filter(user__gender=gender)

        min_age = _parse_int(params.get("min_age"))
        if min_age is not None and 18 <= min_age <= 90:
            qs = qs.filter(user__date_of_birth__lte=dob_cutoff_for_age(min_age))

        max_age = _parse_int(params.get("max_age"))
        if max_age is not None and 18 <= max_age <= 90:
            qs = qs.filter(user__date_of_birth__gte=dob_cutoff_for_age(max_age + 1))

        location = params.get("location", "").strip()
        if location:
            qs = qs.filter(
                Q(city__icontains=location)
                | Q(state__icontains=location)
                | Q(country__icontains=location)
            )

        education = params.get("education", "").strip()
        if education:
            qs = qs.filter(Q(highest_education__icontains=education) | Q(education_details__icontains=education))

        occupation = params.get("occupation", "").strip()
        if occupation:
            qs = qs.filter(occupation__icontains=occupation)

        min_height = _parse_int(params.get("min_height"))
        if min_height is not None:
            qs = qs.filter(height_cm__gte=min_height)

        max_height = _parse_int(params.get("max_height"))
        if max_height is not None:
            qs = qs.filter(height_cm__lte=max_height)

        income_range = params.get("income_range", "").strip()
        if income_range:
            qs = qs.filter(annual_income_range__icontains=income_range)

        marital_status = params.get("marital_status", "").strip().upper()
        if marital_status:
            qs = qs.filter(marital_status=marital_status)

        diet = params.get("diet", "").strip().upper()
        if diet:
            qs = qs.filter(diet=diet)

        # Optional community search strictly respects consent-based visibility
        community = params.get("community", "").strip()
        if community:
            qs = qs.filter(show_community_details=True).filter(
                Q(community__icontains=community) | Q(religion__icontains=community)
            )

        profile_status = params.get("profile_status", "").strip().lower()
        if profile_status == "with_photos":
            qs = qs.filter(photos__isnull=False).distinct()

        preference, _ = PartnerPreference.objects.get_or_create(user=request.user)
        profiles = filter_viewable_profiles(request.user, qs)
        for profile in profiles:
            score, reasons = compute_compatibility(preference, profile)
            profile.compatibility_score = score
            profile.match_reasons = reasons

        sort_by = params.get("sort", "compatibility").strip().lower()
        if sort_by == "newest":
            profiles.sort(key=lambda p: p.created_at, reverse=True)
        elif sort_by == "age_asc":
            profiles.sort(key=lambda p: p.user.age)
        elif sort_by == "age_desc":
            profiles.sort(key=lambda p: p.user.age, reverse=True)
        else:
            profiles.sort(key=lambda p: (p.compatibility_score, p.updated_at), reverse=True)

        paginator = MatchSearchPagination()
        page = paginator.paginate_queryset(profiles, request)
        serialized = PublicProfileCardSerializer(page, many=True, context={"request": request}).data
        return Response(
            {
                "count": len(profiles),
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "disclaimer": MATCH_DISCLAIMER,
                "results": serialized,
            }
        )


def _parse_int(val: str | None) -> int | None:
    if not val:
        return None
    try:
        return int(val)
    except (TypeError, ValueError):
        return None
