from django.contrib import admin

from .models import MatrimonialProfile, ProfilePhoto, ProfileView


@admin.register(MatrimonialProfile)
class MatrimonialProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "city", "occupation", "is_published", "moderation_status", "updated_at"]
    list_filter = ["is_published", "moderation_status", "marital_status", "country"]
    search_fields = ["user__full_name", "user__email", "city", "occupation"]


admin.site.register(ProfilePhoto)
admin.site.register(ProfileView)
