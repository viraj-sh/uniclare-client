from fastapi import Header,  Request

from uniclare_client.core.api import App
from uniclare_client.core.errors import AuthenticationError


def get_app(request: Request) -> App:
    """Return the ``App`` instance created in the interface lifespan."""
    return request.app.state.core

def get_session_token(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise AuthenticationError("Missing or malformed bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise AuthenticationError("Missing bearer token")
    return token
