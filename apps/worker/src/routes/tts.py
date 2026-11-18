import json
import re
from pathlib import Path
from typing import List, Literal
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from ..ai.tts import (
    TTSRequest,
    IndicParlerTTSAdapter,
    SarvamBulbulTTSAdapter,
    ElevenLabsTTSAdapter,
    run_tts_benchmark
)
from ..ai.read_along import default_read_along_service

router = APIRouter(prefix="/tts", tags=["TTS"])

@router.post("/synthesize")
async def synthesize_speech(request: TTSRequest, engine: str = "indic_parler"):
    if engine == "indic_parler":
        adapter = IndicParlerTTSAdapter()
    elif engine == "sarvam_bulbul":
        adapter = SarvamBulbulTTSAdapter()
    elif engine == "elevenlabs":
        adapter = ElevenLabsTTSAdapter()
    else:
        raise HTTPException(status_code=400, detail=f"Unknown TTS engine '{engine}'")

    res = await adapter.synthesize(request)
    media_type = "audio/wav" if res.audio_format == "wav" else "audio/mpeg"

    return Response(
        content=res.audio_bytes,
        media_type=media_type,
        headers={
            "X-TTS-Engine": res.engine_name,
            "X-TTS-Duration-Seconds": str(res.duration_seconds),
            "X-TTS-RTF": str(res.rtf),
            "X-TTS-Estimated-Cost-USD": str(res.estimated_cost_usd)
        }
    )

@router.get("/benchmark")
async def get_benchmark_results():
    passages_file = Path(__file__).resolve().parents[4] / "data" / "tts-benchmarks" / "passages.json"
    if not passages_file.exists():
        raise HTTPException(status_code=404, detail="Benchmark passages not found")

    with open(passages_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    return await run_tts_benchmark(data["passages"])


class ReadAlongRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=8000)
    lang: Literal["en", "hi"] = "en"
    voice: Literal["female", "male"] = "female"
    rate: float = Field(default=1.0, ge=0.5, le=2.0)


class WordTimingModel(BaseModel):
    word: str
    startMs: int
    endMs: int
    charIndex: int


class ReadAlongResponse(BaseModel):
    audioUrl: str
    timings: List[WordTimingModel]
    durationMs: int
    pageHash: str
    engine: str
    cached: bool


_PAGE_HASH_RE = re.compile(r"^[a-f0-9]{32}$")


@router.post("/read-along", response_model=ReadAlongResponse)
async def synthesize_read_along(request: ReadAlongRequest):
    """Synthesizes page audio using Indic Parler-TTS with word timings cached per page hash."""
    try:
        res = await default_read_along_service.synthesize_page(
            text=request.text,
            lang=request.lang,
            voice=request.voice,
            rate=request.rate,
        )
        return ReadAlongResponse(
            audioUrl=res.audioUrl,
            timings=[
                WordTimingModel(
                    word=t.word,
                    startMs=t.startMs,
                    endMs=t.endMs,
                    charIndex=t.charIndex,
                )
                for t in res.timings
            ],
            durationMs=res.durationMs,
            pageHash=res.pageHash,
            engine=res.engine,
            cached=res.cached,
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid read-along page payload")
    except Exception:
        raise HTTPException(status_code=503, detail="Read-along TTS synthesis unavailable")


@router.get("/read-along/audio/{page_hash}")
async def get_read_along_audio(page_hash: str):
    """Streams cached Indic Parler-TTS read-along audio for a page hash."""
    if not _PAGE_HASH_RE.match(page_hash):
        raise HTTPException(status_code=400, detail="Invalid page hash")
    entry = default_read_along_service.get_cached_audio(page_hash)
    if entry is None:
        raise HTTPException(status_code=404, detail="Cached read-along audio not found")
    return Response(
        content=entry.audio_bytes,
        media_type=entry.media_type,
        headers={
            "Cache-Control": "public, max-age=86400, immutable",
            "X-TTS-Engine": entry.engine,
        },
    )
