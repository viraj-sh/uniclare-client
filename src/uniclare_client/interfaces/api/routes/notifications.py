from fastapi import APIRouter, Depends, Query, Security

from uniclare_client.core.api import App
from uniclare_client.core.notifications.schema import Notification
from uniclare_client.interfaces.api.deps import get_app, get_session_token

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[Notification])
async def list_notifications(
    limit: int | None = Query(
        default=None,
        ge=1,
        description="Return at most this many notifications. "
        "Truncates client-side; the upstream API returns the full list.",
    ),
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> list[Notification]:
    """List the current student's notifications, newest first."""
    items = await app.notifications.list(token)
    if limit is not None:
        return items[:limit]
    return items
