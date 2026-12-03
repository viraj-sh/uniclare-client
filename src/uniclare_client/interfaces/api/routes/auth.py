import logging

from fastapi import APIRouter, Depends, Response, Security

from uniclare_client.core.api import App
from uniclare_client.core.auth.schema import Captcha, OtpInfo, Session
from uniclare_client.core.errors import AppError
from uniclare_client.interfaces.api.deps import get_app, get_session_token
from uniclare_client.interfaces.api.schema import (
    LoginRequest,
    OtpRequest,
    ResetPasswordRequest,
)

log = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/captcha", response_model=Captcha)
async def get_captcha(app: App = Depends(get_app)) -> Captcha:
    return await app.auth.get_captcha()


@router.post("/login", response_model=Session)
async def login(body: LoginRequest, app: App = Depends(get_app)) -> Session:
    return await app.auth.login(
        reg_no=body.reg_no,
        password=body.password,
        captcha_code=body.captcha_code,
        session_token=body.session_token,
    )


@router.get("/session")
async def session_status(
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> dict[str, bool]:
    return {"valid": await app.auth.verify_session(token)}


@router.post("/logout", status_code=204)
async def logout(
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> Response:
    try:
        await app.auth.logout(token)
    except AppError:
        log.warning("Logout failed for an invalid/expired session", exc_info=True)
    return Response(status_code=204)


@router.post("/otp", response_model=OtpInfo)
async def request_otp(body: OtpRequest, app: App = Depends(get_app)) -> OtpInfo:
    return await app.auth.request_otp(mobile_no=body.mobile_no)


@router.post("/reset-password", status_code=204)
async def reset_password(
    body: ResetPasswordRequest, app: App = Depends(get_app)
) -> Response:
    await app.auth.reset_password(
        mobile_no=body.mobile_no,
        otp_code=body.otp_code,
        new_password=body.new_password,
        session_token=body.session_token,
    )
    return Response(status_code=204)
