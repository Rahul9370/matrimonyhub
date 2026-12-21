from django.urls import path

from .views import (
    FeaturedProfilesView,
    MyProfileView,
    ProfileDetailView,
    ProfilePhotoDetailView,
    ProfilePhotoImageView,
    ProfilePhotoUploadView,
    RecentlyViewedProfilesView,
)

urlpatterns = [
    path("me/", MyProfileView.as_view(), name="profile-me"),
    path("featured/", FeaturedProfilesView.as_view(), name="profile-featured"),
    path("recently-viewed/", RecentlyViewedProfilesView.as_view(), name="profile-recently-viewed"),
    path("photos/", ProfilePhotoUploadView.as_view(), name="profile-photo-upload"),
    path("photos/<uuid:photo_id>/", ProfilePhotoDetailView.as_view(), name="profile-photo-detail"),
    path("photos/<uuid:photo_id>/image/", ProfilePhotoImageView.as_view(), name="profile-photo-image"),
    path("<uuid:profile_id>/", ProfileDetailView.as_view(), name="profile-detail"),
]
