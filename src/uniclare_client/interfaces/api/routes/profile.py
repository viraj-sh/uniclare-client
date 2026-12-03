from fastapi import APIRouter, Depends, Security

from uniclare_client.core.api import App
from uniclare_client.core.profile.schema import Profile
from uniclare_client.interfaces.api.deps import get_app, get_session_token

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=Profile)
async def get_profile(
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> Profile:
    """Fetch the current student's profile details."""
    return await app.profile.get(token)
