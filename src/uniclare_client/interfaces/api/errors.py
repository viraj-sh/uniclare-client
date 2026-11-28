import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from uniclare_client.core.errors import AppError

log = logging.getLogger(__name__)

# Maps AppError.code -> HTTP status. Codes not listed fall back to 500.
_STATUS_MAP: dict[str, int] = {
    "invalid_credentials": 401,
    "session_expired": 401,
    "authentication_error": 401,
    "invalid_input": 422,
    "not_found": 404,
    "rate_limited": 429,
    "external_timeout": 504,
    "external_unavailable": 503,
    "invalid_response": 502,
    "config_error": 500,
    "app_not_started": 503,
}


async def _app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    status = _STATUS_MAP.get(exc.code, 500)
    return JSONResponse(status_code=status, content={"error": exc.to_dict()})


async def _unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled exception on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "message": "Unexpected error"}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, _app_error_handler)
    app.add_exception_handler(Exception, _unexpected_error_handler)
