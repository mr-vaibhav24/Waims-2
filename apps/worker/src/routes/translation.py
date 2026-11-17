from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

from ..ai.translation import (
    LaTeXFormulaMasker,
    TranslationEngine,
    TranslationSegmentResult,
    TranslationJobResult
)

router = APIRouter(prefix="/translation", tags=["translation"])
translation_engine = TranslationEngine()
masker = LaTeXFormulaMasker()


class MaskTextRequest(BaseModel):
    text: str


class UnmaskTextRequest(BaseModel):
    text: str
    protectedBlocks: List[Dict[str, Any]]


class TranslateSegmentRequest(BaseModel):
    text: str
    index: int = 0
    sourceLanguage: str = "en"
    targetLanguage: str = "hi"


class ProcessDocumentRequest(BaseModel):
    jobId: str
    parentBookId: str
    title: str
    content: str
    sourceLanguage: str = "en"
    targetLanguage: str = "hi"


@router.post("/mask")
async def mask_latex_and_code(req: MaskTextRequest) -> Dict[str, Any]:
    try:
        masked_text, blocks = masker.mask(req.text)
        return {
            "maskedText": masked_text,
            "protectedBlocks": blocks,
            "count": len(blocks)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/unmask")
async def unmask_latex_and_code(req: UnmaskTextRequest) -> Dict[str, Any]:
    try:
        restored = masker.unmask(req.text, req.protectedBlocks)
        return {
            "unmaskedText": restored
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/segment")
async def translate_single_segment(req: TranslateSegmentRequest) -> Dict[str, Any]:
    try:
        seg_res = translation_engine.translate_segment(
            text=req.text,
            index=req.index,
            source_lang=req.sourceLanguage,
            target_lang=req.targetLanguage
        )
        return seg_res.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/process")
async def process_document_translation(req: ProcessDocumentRequest) -> Dict[str, Any]:
    try:
        job_res = translation_engine.process_document(
            job_id=req.jobId,
            parent_book_id=req.parentBookId,
            title=req.title,
            content=req.content,
            source_lang=req.sourceLanguage,
            target_lang=req.targetLanguage
        )
        return job_res.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
