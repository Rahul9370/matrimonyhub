from django.urls import path

from .views import (
    BlockDeleteView,
    BlockListCreateView,
    InterestListCreateView,
    InterestRespondView,
    ReportCreateView,
    ShortlistDeleteView,
    ShortlistListCreateView,
)

urlpatterns = [
    path("interests/", InterestListCreateView.as_view(), name="interactions-interests"),
    path("interests/<uuid:interest_id>/respond/", InterestRespondView.as_view(), name="interactions-interest-respond"),
    path("shortlist/", ShortlistListCreateView.as_view(), name="interactions-shortlist"),
    path("shortlist/<uuid:profile_id>/", ShortlistDeleteView.as_view(), name="interactions-shortlist-delete"),
    path("blocks/", BlockListCreateView.as_view(), name="interactions-blocks"),
    path("blocks/<uuid:user_id>/", BlockDeleteView.as_view(), name="interactions-block-delete"),
    path("reports/", ReportCreateView.as_view(), name="interactions-reports"),
]
