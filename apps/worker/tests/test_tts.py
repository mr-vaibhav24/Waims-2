import asyncio
from fastapi.testclient import TestClient
from src.main import app
from src.ai.tts import (
    TTSRequest,
    IndicParlerTTSAdapter,
    SarvamBulbulTTSAdapter,
    ElevenLabsTTSAdapter,
    run_tts_benchmark
)

client = TestClient(app)

def test_indic_parler_adapter():
    adapter = IndicParlerTTSAdapter()
    req = TTSRequest(text="यह एक परीक्षण वाक्य है।", language="hi")
    res = asyncio.run(adapter.synthesize(req))

    assert res.engine_name == "indic_parler"
    assert res.duration_seconds > 0
    assert len(res.audio_bytes) > 0
    assert res.audio_bytes[:4] == b"RIFF"
    assert res.estimated_cost_usd == 0.00
    assert res.audio_format == "wav"

def test_sarvam_adapter():
    adapter = SarvamBulbulTTSAdapter()
    req = TTSRequest(text="Artificial Intelligence and neural attention.", language="en")
    res = asyncio.run(adapter.synthesize(req))

    assert res.engine_name == "sarvam_bulbul"
    assert res.duration_seconds > 0
    assert len(res.audio_bytes) > 0
    assert res.estimated_cost_usd > 0
    assert res.estimated_cost_usd < 0.01

def test_elevenlabs_adapter():
    adapter = ElevenLabsTTSAdapter()
    req = TTSRequest(text="Testing ElevenLabs audio output.", language="en")
    res = asyncio.run(adapter.synthesize(req))

    assert res.engine_name == "elevenlabs"
    assert res.estimated_cost_usd > 0.001

def test_run_tts_benchmark():
    passages = [
        {"id": "test_en", "language": "en", "domain": "Tech", "text": "Deep learning models require optimization."},
        {"id": "test_hi", "language": "hi", "domain": "Science", "text": "सौर ऊर्जा एक स्वच्छ विकल्प है।"}
    ]
    bench = asyncio.run(run_tts_benchmark(passages))
    assert bench["passages_count"] == 2
    assert len(bench["evaluation"]) == 3
    assert bench["recommendation"]["primary_default"] == "indic_parler"

def test_api_tts_synthesize():
    response = client.post(
        "/tts/synthesize?engine=indic_parler",
        json={"text": "Hello world from WAIMS audio engine", "language": "en"}
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"
    assert response.headers["x-tts-engine"] == "indic_parler"

def test_api_tts_benchmark_endpoint():
    response = client.get("/tts/benchmark")
    assert response.status_code == 200
    data = response.json()
    assert "evaluation" in data
    assert "recommendation" in data
