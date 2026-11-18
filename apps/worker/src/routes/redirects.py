from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from ..ai.redirects import (
    TOP_50_LEGACY_REDIRECTS,
    resolve_legacy_redirect,
    RedirectTelemetryManager,
)

router = APIRouter(prefix="/ai/redirects", tags=["redirects"])
_telemetry = RedirectTelemetryManager()


class ResolveRequest(BaseModel):
    path_or_url: str
    host: Optional[str] = None
    base_url: Optional[str] = None


class LogMissRequest(BaseModel):
    path: str
    referrer: Optional[str] = None
    user_agent: Optional[str] = None


@router.post("/resolve")
def resolve_endpoint(req: ResolveRequest):
    """Resolves legacy waims.co.in path to canonical WAIMS 2.0 path."""
    try:
        res = resolve_legacy_redirect(
            input_path_or_url=req.path_or_url,
            host=req.host,
            base_url=req.base_url,
        )
        return res
    except Exception:
        raise HTTPException(status_code=500, detail="Redirect resolution failed")


@router.post("/log-miss")
def log_miss_endpoint(req: LogMissRequest):
    """Logs 404 miss on legacy path for Search Console telemetry."""
    try:
        entry = _telemetry.log_miss(
            path=req.path,
            referrer=req.referrer,
            user_agent=req.user_agent,
        )
        return entry
    except Exception:
        raise HTTPException(status_code=500, detail="Redirect miss logging failed")


@router.get("/misses")
def get_misses_endpoint():
    """Retrieves top 404 misses sorted by hit count."""
    return {"misses": _telemetry.get_misses()}


@router.get("/top50")
def get_top50_endpoint():
    """Returns canonical list of top 50 legacy redirect rules."""
    return {"rules": TOP_50_LEGACY_REDIRECTS}

