from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from ..ai.assistant import AskThisBookService, WhisperSTTAdapter
from ..ai.rag import RagHybridRetriever, RagIndexStore

router = APIRouter(prefix="/ai/assistant", tags=["assistant"])

# Initialize service with an empty RAG index until real opted-in books are indexed
_store = RagIndexStore()
_retriever = RagHybridRetriever(_store)
_service = AskThisBookService(_retriever)
_stt = WhisperSTTAdapter()


class AskRequest(BaseModel):
    query: Optional[str] = None
    book_id: Optional[str] = None
    audio_base64: Optional[str] = None
    audio_format: str = "wav"
    language: str = "auto"
    is_member: bool = False
    include_voice_output: bool = False


class STTRequest(BaseModel):
    audio_base64: str
    audio_format: str = "wav"
    language: str = "auto"


@router.post("/ask")
async def ask_endpoint(req: AskRequest):
    """Text and voice question answering with cited sources and no-hallucination refusal."""
    try:
        res = await _service.ask(
            query=req.query,
            audio_base64=req.audio_base64,
            audio_format=req.audio_format,
            book_id=req.book_id,
            language=req.language,
            is_member=req.is_member,
            include_voice_output=req.include_voice_output,
        )
        return res
    except Exception:
        raise HTTPException(status_code=500, detail="Assistant query failed")


@router.post("/stt")
def stt_endpoint(req: STTRequest):
    """Transcribes audio input using Whisper STT."""
    try:
        res = _stt.transcribe_base64(req.audio_base64, req.audio_format, req.language)
        if res.get("unavailable"):
            raise HTTPException(status_code=503, detail="Speech-to-text backend unavailable")
        return res
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Speech-to-text processing failed")


@router.post("/voice-chat")
async def voice_chat_endpoint(req: AskRequest):
    """Full voice round-trip: Voice In (STT) -> Cited Answer -> Voice Out (TTS)."""
    try:
        req.include_voice_output = True
        res = await _service.ask(
            query=req.query,
            audio_base64=req.audio_base64,
            audio_format=req.audio_format,
            book_id=req.book_id,
            language=req.language,
            is_member=req.is_member,
            include_voice_output=True,
        )
        return res
    except Exception:
        raise HTTPException(status_code=500, detail="Voice assistant query failed")

