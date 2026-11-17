from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from src.ai.pagination import default_pagination_engine

router = APIRouter(prefix="/api/worker/pagination", tags=["Pagination"])


class ChapterPayload(BaseModel):
    id: str
    title: str
    html: str
    author: Optional[str] = None
    footnotes: Optional[List[Dict[str, Any]]] = None


class RenderManifestRequest(BaseModel):
    bookId: str
    bookTitle: str
    chapters: List[ChapterPayload]
    templateId: Optional[str] = "academic-monograph"
    trimId: Optional[str] = "royal"
    language: Optional[str] = "en"


class ValidateHindiRequest(BaseModel):
    text: str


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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/validate-hindi")
async def validate_hindi(payload: ValidateHindiRequest):
    try:
        return default_pagination_engine.validate_hindi(payload.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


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
