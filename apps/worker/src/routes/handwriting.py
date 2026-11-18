"""
FastAPI router for self-hosted Hindi & English handwriting recognition (Queue v6 #10).
Endpoint: POST /handwriting/recognize
"""

from __future__ import annotations

import time
from collections import defaultdict
from typing import Dict, List, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from ..ai.handwriting import (
    HandwritingBackendUnavailableError,
    InvalidPngImageError,
    default_handwriting_recognizer,
)

router = APIRouter(prefix="/handwriting", tags=["Handwriting"])

# Per-IP sliding window rate limiter: 30 requests / 60s
_RATE_WINDOW_SECONDS = 60.0
_RATE_MAX_REQUESTS = 30
_rate_hits: Dict[str, List[float]] = defaultdict(list)


def _check_rate_limit(client_key: str) -> bool:
    now = time.monotonic()
    hits = [t for t in _rate_hits[client_key] if now - t < _RATE_WINDOW_SECONDS]
    if len(hits) >= _RATE_MAX_REQUESTS:
        _rate_hits[client_key] = hits
        return False
    hits.append(now)
    _rate_hits[client_key] = hits
    return True


class HandwritingRecognizeRequest(BaseModel):
    image_base64: str = Field(..., min_length=16, description="Base64-encoded PNG line image (<= 2 MB)")
    lang: Literal["en", "hi"] = Field(default="hi", description="Target language script: 'hi' (Devanagari) or 'en'")


class HandwritingRecognizeResponse(BaseModel):
    text: str
    lang: Literal["en", "hi"]
    engine: str
    latency_ms: int
    stored: bool = False


@router.post("/recognize", response_model=HandwritingRecognizeResponse)
def recognize_handwriting(req: HandwritingRecognizeRequest, request: Request):
    """
    Recognizes a single handwritten line PNG image into Unicode text (Devanagari or Latin).
    - Rate limited per client IP (30 req/min).
    - Zero image persistence (processed strictly in memory).
    - Fails closed with HTTP 503 if the self-hosted open-source model is not installed.
    """
    client_host = request.client.host if request.client else "unknown"
    if not _check_rate_limit(client_host):
        raise HTTPException(
            status_code=429,
            detail="Handwriting recognition rate limit exceeded",
            headers={"Retry-After": "60"},
        )

    try:
        result = default_handwriting_recognizer.recognize(req.image_base64, req.lang)
        return HandwritingRecognizeResponse(
            text=result.text,
            lang=result.lang,
            engine=result.engine,
            latency_ms=result.latency_ms,
            stored=result.stored,
        )
    except InvalidPngImageError:
        raise HTTPException(status_code=400, detail="Invalid PNG image payload")
    except HandwritingBackendUnavailableError:
        raise HTTPException(
            status_code=503,
            detail="Handwriting recognition service unavailable",
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Handwriting recognition failed")
