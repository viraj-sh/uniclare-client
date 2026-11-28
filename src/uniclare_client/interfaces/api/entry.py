import sys


def run() -> None:
    try:
        import uvicorn
    except ModuleNotFoundError as exc:
        if exc.name == "uvicorn":
            sys.exit(
                "Missing API server dependency. Install: "
                "uv pip install 'uniclare-client[api]' uvicorn"
            )
        raise

    try:
        from uniclare_client.core.config import Settings
        from uniclare_client.interfaces.api.app import app
    except ModuleNotFoundError as exc:
        if exc.name == "fastapi":
            sys.exit(
                "Missing API dependencies. Install: "
                "uv pip install 'uniclare-client[api]'"
            )
        raise

    settings = Settings()
    uvicorn.run(
        app,
        host=settings.api_host,
        port=settings.api_port,
    )
