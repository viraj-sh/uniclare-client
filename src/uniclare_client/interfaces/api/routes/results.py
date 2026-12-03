from fastapi import APIRouter, Depends, Security

from uniclare_client.core.api import App
from uniclare_client.core.results.schema import Result, ResultSummary
from uniclare_client.interfaces.api.deps import get_app, get_session_token

router = APIRouter(prefix="/results", tags=["results"])


@router.get("", response_model=list[ResultSummary])
async def list_results(
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> list[ResultSummary]:
    """List the current student's exam results, newest first."""
    return await app.results.list(token)


@router.get("/{exam_no}", response_model=Result)
async def get_result_details(
    exam_no: str,
    token: str = Security(get_session_token),
    app: App = Depends(get_app),
) -> Result:
    """Fetch the complete details of a specific exam result.

    ``exam_no`` is the ``year`` field from the list endpoint (e.g. ``F-2026-1``).
    The registration number is derived from the current session's profile.
    """
    profile = await app.profile.get(token)
    return await app.results.details(
        exam_no=exam_no,
        reg_no=profile.reg_no,
        session_token=token,
    )
