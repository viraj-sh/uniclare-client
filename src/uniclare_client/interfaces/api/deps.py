from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from uniclare_client.core.api import App
from uniclare_client.core.errors import AuthenticationError

http_bearer = HTTPBearer()

def get_app(request: Request) -> App:
    """Return the ``App`` instance created in the interface lifespan."""
    return request.app.state.core

async def get_session_token(
    credentials: HTTPAuthorizationCredentials = Depends(http_bearer)
) -> str:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Missing or malformed bearer token")
    token = credentials.credentials
    if not token:
        raise AuthenticationError("Missing bearer token")
    return token
