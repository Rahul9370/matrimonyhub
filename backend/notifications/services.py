from notifications.models import Notification


def create_notification(
    *,
    recipient,
    notification_type: str,
    title: str,
    body: str,
    target_url: str = "",
) -> Notification:
    return Notification.objects.create(
        recipient=recipient,
        notification_type=notification_type,
        title=title[:140],
        body=body[:400],
        target_url=target_url[:200],
    )
