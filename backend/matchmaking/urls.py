from django.urls import path

from .views import RecommendedMatchesView, SearchProfilesView

urlpatterns = [
    path("recommended/", RecommendedMatchesView.as_view(), name="matches-recommended"),
    path("search/", SearchProfilesView.as_view(), name="matches-search"),
]
