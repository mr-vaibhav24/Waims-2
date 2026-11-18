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
    TransliterationUnavailableError,
    default_handwriting_recognizer,
    default_indic_xlit,
    default_mixed_handwriting_engine,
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


class WordImageInput(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    imageBase64: str = Field(..., min_length=16)


class RecognizeWordsRequest(BaseModel):
    words: List[WordImageInput] = Field(..., min_length=1, max_length=40)
    langHint: Literal["auto", "hi", "en"] = "auto"


class WordCandidateResponse(BaseModel):
    text: str
    script: Literal["hi", "en"]
    confidence: float
    source: str
    dictionaryBoosted: bool


class RecognizedWordResponse(BaseModel):
    wordId: str
    best: str
    script: Literal["hi", "en"]
    confidence: float
    candidates: List[WordCandidateResponse]
    transliterationDevanagari: List[str]


class RecognizeWordsResponse(BaseModel):
    lineText: str
    words: List[RecognizedWordResponse]
    engine: str
    latencyMs: int
    stored: bool = False


class TransliterateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=120)
    topK: int = Field(default=3, ge=1, le=5)


class TransliterateResponse(BaseModel):
    sourceText: str
    candidates: List[str]
    engine: str = "ai4bharat-indicxlit-mit"


@router.post("/recognize-words", response_model=RecognizeWordsResponse)
def recognize_handwriting_words(req: RecognizeWordsRequest, request: Request):
    """
    P2-T27b Word-level mixed Hindi + English handwriting recognition.
    Returns top-3 n-best candidates per word with Hunspell rescoring and optional IndicXlit toggle.
    """
    client_host = request.client.host if request.client else "unknown"
    if not _check_rate_limit(client_host):
        raise HTTPException(
            status_code=429,
            detail="Handwriting recognition rate limit exceeded",
            headers={"Retry-After": "60"},
        )

    try:
        res = default_mixed_handwriting_engine.recognize_words(
            [(w.id, w.imageBase64) for w in req.words],
            lang_hint=req.langHint,
        )
        return RecognizeWordsResponse(
            lineText=res.lineText,
            words=[
                RecognizedWordResponse(
                    wordId=w.wordId,
                    best=w.best,
                    script=w.script,
                    confidence=w.confidence,
                    candidates=[
                        WordCandidateResponse(
                            text=c.text,
                            script=c.script,
                            confidence=c.confidence,
                            source=c.source,
                            dictionaryBoosted=c.dictionaryBoosted,
                        )
                        for c in w.candidates
                    ],
                    transliterationDevanagari=w.transliterationDevanagari,
                )
                for w in res.words
            ],
            engine=res.engine,
            latencyMs=res.latencyMs,
            stored=False,
        )
    except InvalidPngImageError:
        raise HTTPException(status_code=400, detail="Invalid PNG word image payload")
    except HandwritingBackendUnavailableError:
        raise HTTPException(status_code=503, detail="Mixed handwriting engine unavailable")
    except Exception:
        raise HTTPException(status_code=500, detail="Word handwriting recognition failed")


@router.post("/transliterate", response_model=TransliterateResponse)
def transliterate_roman_to_devanagari(req: TransliterateRequest, request: Request):
    """P2-T27b AI4Bharat IndicXlit (MIT) Roman-Hindi to Devanagari transliteration."""
    client_host = request.client.host if request.client else "unknown"
    if not _check_rate_limit(client_host):
        raise HTTPException(
            status_code=429,
            detail="Transliteration rate limit exceeded",
            headers={"Retry-After": "60"},
        )

    try:
        candidates = default_indic_xlit.transliterate(req.text, top_k=req.topK)
        return TransliterateResponse(sourceText=req.text, candidates=candidates)
    except TransliterationUnavailableError:
        raise HTTPException(status_code=503, detail="IndicXlit transliteration model unavailable")
    except Exception:
        raise HTTPException(status_code=500, detail="Transliteration failed")
