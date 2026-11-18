from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional

from ..ai.alignment import (
    ForcedAligner,
    AlignmentQualityAssessor,
    ChapterAlignmentResult,
    QualityReport
)

router = APIRouter(prefix="/alignment", tags=["Forced Alignment"])

class TextNodeInput(BaseModel):
    page_id: str
    sentence_id: str
    text: str

class ChapterAlignmentRequest(BaseModel):
    chapter_id: str
    text_nodes: List[TextNodeInput]
    audio_duration_seconds: float
    has_disclosure_clip: bool = False
    language: str = "en"

class ChapterAlignmentResponse(BaseModel):
    result: ChapterAlignmentResult
    quality_report: QualityReport

@router.post("/align", response_model=ChapterAlignmentResponse)
async def align_chapter_audio(request: ChapterAlignmentRequest):
    if not request.text_nodes:
        raise HTTPException(status_code=400, detail="Cannot align empty text nodes")
    if request.audio_duration_seconds <= 0:
        raise HTTPException(status_code=400, detail="Audio duration must be greater than zero")

    aligner = ForcedAligner()
    result = aligner.align_chapter(
        chapter_id=request.chapter_id,
        text_nodes=[node.model_dump() for node in request.text_nodes],
        audio_bytes=b"",  # Aligner computes acoustic timeline based on duration and text
        audio_duration_seconds=request.audio_duration_seconds,
        has_disclosure_clip=request.has_disclosure_clip,
        language=request.language
    )

    quality_report = AlignmentQualityAssessor.evaluate(
        quality_score=result.quality_score,
        issues=result.review_reasons
    )

    return ChapterAlignmentResponse(
        result=result,
        quality_report=quality_report
    )

