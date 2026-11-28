import logging
from importlib.resources import as_file, files
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from starlette.staticfiles import StaticFiles

log = logging.getLogger(__name__)


def _static_dir() -> Path | None:
    """Return the bundled static directory, or None if it wasn't built.

    Uses importlib.resources so it works from a wheel or a compiled binary,
    not just a source checkout.
    """
    try:
        resource = files("uniclare_client.interfaces.api") / "static"
        if not resource.is_dir():
            return None
        return Path(str(resource))
    except (ModuleNotFoundError, FileNotFoundError):
        return None


def mount_frontend(app: FastAPI) -> None:
    """Mount the built SPA at ``/`` with history fallback.

    Must be called **after** all ``/api`` routers are registered so the API
    takes precedence. No-op if the frontend was not built.
    """
    static_dir = _static_dir()
    if static_dir is None:
        log.warning("Frontend static assets not found; serving API only")
        return

    index = static_dir / "index.html"
    if not index.is_file():
        log.warning("Frontend index.html not found in %s; serving API only", static_dir)
        return

    assets = static_dir / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets)), name="assets")

    @app.get("/", include_in_schema=False)
    async def _index() -> FileResponse:
        return FileResponse(index)

    @app.get("/{path:path}", include_in_schema=False)
    async def _spa_fallback(path: str) -> FileResponse:
        # Serve a real file if it exists (favicon, manifest, etc.),
        # otherwise hand back index.html so client-side routing works.
        candidate = (static_dir / path).resolve()
        if candidate.is_file() and candidate.is_relative_to(static_dir.resolve()):
            return FileResponse(candidate)
        return FileResponse(index)
