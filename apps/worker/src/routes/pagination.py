import logging
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from src.ai.pagination import default_pagination_engine

router = APIRouter(prefix="/api/worker/pagination", tags=["Pagination"])


log = logging.getLogger("waims.pagination")


class ChapterPayload(BaseModel):
    id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,64}$")
    title: str = Field(..., max_length=300)
    html: str = Field(..., max_length=500_000)
    author: Optional[str] = Field(default=None, max_length=200)
    footnotes: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=1000)


class RenderManifestRequest(BaseModel):
    bookId: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,64}$")
    bookTitle: str = Field(..., max_length=300)
    chapters: List[ChapterPayload] = Field(..., min_length=1, max_length=200)
    templateId: Optional[str] = "academic-monograph"
    trimId: Optional[str] = "royal"
    language: Optional[str] = "en"


class ValidateHindiRequest(BaseModel):
    text: str = Field(..., max_length=200_000)


@router.post("/render")
async def render_pagination(payload: RenderManifestRequest):
    try:
        chapters_dict = [c.model_dump() for c in payload.chapters]
        result = default_pagination_engine.render_manifest(
            book_id=payload.bookId,
            book_title=payload.bookTitle,
            chapters=chapters_dict,
            template_id=payload.templateId,
            trim_id=payload.trimId,
        )
        return result
    except Exception:
        log.exception("Pagination worker failure")
        raise HTTPException(status_code=500, detail="Pagination failed")


@router.post("/validate-hindi")
async def validate_hindi(payload: ValidateHindiRequest):
    try:
        return default_pagination_engine.validate_hindi(payload.text)
    except Exception:
        log.exception("Pagination worker failure")
        raise HTTPException(status_code=500, detail="Pagination failed")


@router.get("/templates")
async def list_templates():
    return {
        "templates": [
            {
                "id": "academic-monograph",
                "name": "Academic Monograph",
                "category": "academic",
                "defaultTrim": "royal",
            },
            {
                "id": "general-trade",
                "name": "General Trade & Edited Collection",
                "category": "trade",
                "defaultTrim": "demy-octavo",
            },
        ],
        "trimSizes": default_pagination_engine.STANDARD_TRIM_SIZES,
    }
