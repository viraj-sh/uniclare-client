from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from uniclare_client import __version__
from uniclare_client.core.api import App
from uniclare_client.core.config import Settings
from uniclare_client.interfaces.api.errors import register_exception_handlers
from uniclare_client.interfaces.api.routes.auth import router as auth_router
from uniclare_client.interfaces.api.routes.notifications import (
    router as notifications_router,
)
from uniclare_client.interfaces.api.routes.profile import router as profile_router
from uniclare_client.interfaces.api.routes.results import router as results_router
from uniclare_client.interfaces.api.routes.system import router as system_router
from uniclare_client.interfaces.api.static import mount_frontend


@asynccontextmanager
async def lifespan(app: FastAPI):
    core = App(Settings())
    await core.start()
    app.state.core = core
    try:
        yield
    finally:
        await core.close()


def create_app() -> FastAPI:
    app = FastAPI(
        title="uniclare-client",
        version=__version__,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)
    app.include_router(system_router, prefix="/api")
    app.include_router(auth_router, prefix="/api")
    app.include_router(profile_router, prefix="/api")
    app.include_router(results_router, prefix="/api")
    app.include_router(notifications_router, prefix="/api")
    mount_frontend(app)
    return app


app = create_app()
