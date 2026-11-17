from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

from ..ai.grammar import default_grammar_engine

router = APIRouter(prefix="/grammar", tags=["grammar"])


class CheckGrammarRequest(BaseModel):
    text: str
    language: Optional[str] = "auto"
    includeAiSuggestions: Optional[bool] = False
    ignoredWords: Optional[List[str]] = None


@router.post("/check")
async def check_grammar_and_spelling(req: CheckGrammarRequest) -> Dict[str, Any]:
    try:
        report = default_grammar_engine.check(
            text=req.text,
            lang=req.language or "auto",
            ignored_words=req.ignoredWords or []
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grammar check failed: {str(e)}")
