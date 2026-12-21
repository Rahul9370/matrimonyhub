from django.urls import path

from .views import MyPartnerPreferenceView

urlpatterns = [
    path("me/", MyPartnerPreferenceView.as_view(), name="preferences-me"),
]
