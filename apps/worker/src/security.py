"""Security setup for the internal worker (QC fix, P0-T02).

The worker is an internal service: only the web app calls it.
- CORS: only origins listed in WORKER_ALLOWED_ORIGINS (no wildcard, no credentials).
- Auth: every route except /health and / needs the X-Internal-Token header
  matching WORKER_INTERNAL_TOKEN. In production the token is mandatory.
- API docs (/docs, /openapi.json) are disabled in production.
"""
import hmac
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

PUBLIC_PATHS = {"/", "/health"}


def is_production() -> bool:
    env = os.getenv("APP_ENV") or os.getenv("ENVIRONMENT") or os.getenv("NODE_ENV") or "development"
    return env == "production"


def allowed_origins() -> list[str]:
    raw = os.getenv("WORKER_ALLOWED_ORIGINS", "http://localhost:3000")
    return [o.strip() for o in raw.split(",") if o.strip() and o.strip() != "*"]


def install_security(app: FastAPI) -> None:
    token = os.getenv("WORKER_INTERNAL_TOKEN", "")
    if is_production() and len(token) < 32:
        raise RuntimeError("WORKER_INTERNAL_TOKEN (32+ chars) is required in production")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-Internal-Token"],
    )

    @app.middleware("http")
    async def require_internal_token(request: Request, call_next):
        current = os.getenv("WORKER_INTERNAL_TOKEN", "")
        if request.method != "OPTIONS" and request.url.path not in PUBLIC_PATHS and current:
            sent = request.headers.get("x-internal-token", "")
            if not hmac.compare_digest(sent.encode(), current.encode()):
                return JSONResponse({"detail": "Unauthorized"}, status_code=401)
        return await call_next(request)


def docs_kwargs() -> dict:
    if is_production():
        return {"docs_url": None, "redoc_url": None, "openapi_url": None}
    return {}
