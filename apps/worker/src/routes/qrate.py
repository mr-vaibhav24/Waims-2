from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from src.ai.qrate import default_qrate_scorer
from src.ai.providers.base import ProviderUnavailable

router = APIRouter(prefix="/api/worker/qrate", tags=["Qrate Assessment"])


class QrateDraftRequest(BaseModel):
    bookId: str
    bookTitle: str
    manuscriptText: str
    lensOverrides: Optional[Dict[str, bool]] = None
    authorId: Optional[str] = None


class QrateAppealPayload(BaseModel):
    assessmentId: str
    bookId: str
    authorId: str
    disputedDimensions: List[str]
    appealJustification: str
    counterEvidence: Optional[List[str]] = None


@router.post("/draft")
async def generate_qrate_draft(payload: QrateDraftRequest):
    try:
        card = await default_qrate_scorer.evaluate_async(
            book_id=payload.bookId,
            book_title=payload.bookTitle,
            raw_text=payload.manuscriptText,
            lens_overrides=payload.lensOverrides,
            author_credibility=None, # Credibility must be computed from stored author history, not passed by caller
        )
        return card
    except ProviderUnavailable as e:
        raise HTTPException(status_code=503, detail="AI scoring service unavailable")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Qrate scoring failed")


@router.get("/rubric")
async def get_rubric():
    return {
        "dimensions": default_qrate_scorer.DIMENSIONS,
        "gradeBands": default_qrate_scorer.GRADE_BANDS,
    }


@router.post("/appeal")
async def process_appeal(payload: QrateAppealPayload):
    if len(payload.appealJustification) < 50:
        raise HTTPException(status_code=400, detail="Appeal justification must be at least 50 characters.")
    return {
        "success": True,
        "assessmentId": payload.assessmentId,
        "status": "appealed",
        "message": "Appeal lodged. Qrate cannot be bought or influenced by payment.",
    }
