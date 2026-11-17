from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

from ..ai.similarity import default_similarity_engine

router = APIRouter(prefix="/similarity", tags=["similarity"])

class IndexDocumentRequest(BaseModel):
    documentId: str
    title: str
    text: str
    author: Optional[str] = None

class CheckSimilarityRequest(BaseModel):
    documentId: str
    title: str
    text: str
    authorId: Optional[str] = None
    minSpanChars: Optional[int] = 30

@router.post("/index")
async def index_document_for_similarity(req: IndexDocumentRequest) -> Dict[str, Any]:
    try:
        default_similarity_engine.index_document(
            doc_id=req.documentId,
            title=req.title,
            text=req.text,
            author=req.author
        )
        return {
            "status": "indexed",
            "documentId": req.documentId,
            "corpusSize": len(default_similarity_engine.document_metadata)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/check")
async def check_document_similarity(req: CheckSimilarityRequest) -> Dict[str, Any]:
    try:
        report = default_similarity_engine.check_document(
            doc_id=req.documentId,
            title=req.title,
            text=req.text,
            author_id=req.authorId,
            min_span_chars=req.minSpanChars or 30
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
