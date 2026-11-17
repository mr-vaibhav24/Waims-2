from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from src.ai.qrate import default_qrate_scorer

router = APIRouter(prefix="/api/worker/qrate", tags=["Qrate Assessment"])


class QrateDraftRequest(BaseModel):
    bookId: str
    bookTitle: str
    manuscriptText: str
    lensOverrides: Optional[Dict[str, bool]] = None
    authorCredibility: Optional[int] = 85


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
        card = default_qrate_scorer.evaluate(
            book_id=payload.bookId,
            book_title=payload.bookTitle,
            raw_text=payload.manuscriptText,
            lens_overrides=payload.lensOverrides,
            author_credibility=payload.authorCredibility or 85,
        )
        return card
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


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
