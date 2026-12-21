from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsActiveAccount
from preferences.models import PartnerPreference
from preferences.serializers import PartnerPreferenceSerializer


class MyPartnerPreferenceView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        pref, _ = PartnerPreference.objects.get_or_create(user=request.user)
        return Response(PartnerPreferenceSerializer(pref).data)

    def patch(self, request):
        pref, _ = PartnerPreference.objects.get_or_create(user=request.user)
        serializer = PartnerPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def put(self, request):
        return self.patch(request)
