from django.urls import path

from .views import ConversationListView, ConversationMessagesView, ConversationWithUserView

urlpatterns = [
    path("conversations/", ConversationListView.as_view(), name="messaging-conversations"),
    path("conversations/with/<uuid:user_id>/", ConversationWithUserView.as_view(), name="messaging-conversation-with"),
    path("conversations/<uuid:conversation_id>/messages/", ConversationMessagesView.as_view(), name="messaging-messages"),
]
