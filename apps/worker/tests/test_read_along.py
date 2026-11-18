import pytest
from fastapi.testclient import TestClient

from src.main import app
from src.ai.read_along import (
    compute_page_hash,
    compute_word_timings,
    default_read_along_service,
)

client = TestClient(app)


def test_compute_word_timings_matches_exact_char_indices_for_english_and_hindi():
    text = "Quantum physics क्वांटम भौतिकी works."
    timings = compute_word_timings(text, 2000)
    assert len(timings) == 5
    for t in timings:
        assert text[t.charIndex : t.charIndex + len(t.word)] == t.word
        assert t.endMs > t.startMs
    assert timings[-1].endMs == 2000


def test_read_along_endpoint_caches_by_page_hash_and_serves_audio():
    default_read_along_service.clear_cache()
    payload = {
        "text": "Chapter One introduces academic research methods in India.",
        "lang": "en",
        "voice": "female",
        "rate": 1.0,
    }
    res1 = client.post("/tts/read-along", json=payload)
    assert res1.status_code == 200
    body1 = res1.json()
    assert body1["cached"] is False
    assert body1["audioUrl"].startswith("/tts/read-along/audio/")
    assert len(body1["timings"]) == 8
    assert body1["timings"][0]["word"] == "Chapter"
    assert body1["timings"][0]["charIndex"] == 0

    # Second identical call hits the page-hash cache
    res2 = client.post("/tts/read-along", json=payload)
    assert res2.status_code == 200
    body2 = res2.json()
    assert body2["cached"] is True
    assert body2["pageHash"] == body1["pageHash"]

    # Fetch audio bytes by pageHash
    audio_res = client.get(body1["audioUrl"])
    assert audio_res.status_code == 200
    assert audio_res.headers["content-type"].startswith("audio/")
    assert len(audio_res.content) > 0


def test_read_along_audio_rejects_invalid_hash_with_400_and_missing_with_404():
    bad = client.get("/tts/read-along/audio/not-a-valid-hash")
    assert bad.status_code == 400

    missing = client.get(f"/tts/read-along/audio/{compute_page_hash('never-synthesized', 'en', 'female', 1.0)}")
    assert missing.status_code == 404
