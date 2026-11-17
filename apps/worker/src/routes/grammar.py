import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal

from ..ai.grammar import default_grammar_engine

router = APIRouter(prefix="/grammar", tags=["grammar"])


log = logging.getLogger("waims.grammar")

MAX_TEXT_CHARS = 20_000


class CheckGrammarRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_TEXT_CHARS)
    language: Literal["auto", "en", "hi"] = "auto"
    includeAiSuggestions: Optional[bool] = False
    ignoredWords: Optional[List[str]] = Field(default=None, max_length=500)


@router.post("/check")
async def check_grammar_and_spelling(req: CheckGrammarRequest) -> Dict[str, Any]:
    try:
        report = default_grammar_engine.check(
            text=req.text,
            lang=req.language,
            ignored_words=req.ignoredWords or []
        )
        return report
    except Exception:
        log.exception("Grammar check failed")
        raise HTTPException(status_code=500, detail="Grammar check failed")
