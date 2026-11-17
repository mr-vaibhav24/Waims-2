import json
from pathlib import Path
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from ..ai.tts import (
    TTSRequest,
    IndicParlerTTSAdapter,
    SarvamBulbulTTSAdapter,
    ElevenLabsTTSAdapter,
    run_tts_benchmark
)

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
