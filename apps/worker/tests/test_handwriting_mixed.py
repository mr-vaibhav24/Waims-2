"""
P2-T27b pytest suite: word-level mixed Hindi + English handwriting recognition,
top-3 n-best candidates, Hunspell rescoring (high-confidence preservation >= 0.85),
AI4Bharat IndicXlit transliteration (503 fail-closed), and 50-line benchmark manifest check.
"""

from __future__ import annotations

import base64
import json
from pathlib import Path
from typing import List, Tuple

import pytest
from fastapi.testclient import TestClient

from src.ai.handwriting.mixed_engine import (
    BilingualHunspellRescorer,
    HandwritingBackendUnavailableError,
    IndicXlitTransliterator,
    MixedHandwritingEngine,
    TransliterationUnavailableError,
    WordCandidate,
)
from src.main import app

# Valid 1x1 PNG bytes
VALID_PNG_BYTES = bytes(
    [
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
        0x89, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E,
        0x44, 0xAE, 0x42, 0x60, 0x82,
    ]
)


def make_tagged_png_b64(tag: str) -> str:
    """Produces a valid PNG payload with a unique trailing marker for deterministic test lookup."""
    return base64.b64encode(VALID_PNG_BYTES + tag.encode("utf-8")).decode("ascii")


def test_mixed_hindi_english_line_jaipur_acceptance() -> None:
    """Acceptance: 'मैं यहाँ जाना चाहता हूँ in Jaipur' returns both scripts accurately with top-3 n-best."""
    expected = [
        ("w1", "मैं", "hi", 0.94),
        ("w2", "यहाँ", "hi", 0.91),
        ("w3", "जाना", "hi", 0.89),
        ("w4", "चाहता", "hi", 0.90),
        ("w5", "हूँ", "hi", 0.93),
        ("w6", "in", "en", 0.92),
        ("w7", "Jaipur", "en", 0.95),
    ]

    def fake_runner(png_bytes: bytes, script: str) -> List[Tuple[str, float, str]]:
        tag = png_bytes[len(VALID_PNG_BYTES) :].decode("utf-8")
        for wid, word, true_script, conf in expected:
            if tag == wid:
                if script == true_script:
                    return [
                        (word, conf, f"test-{script}-model"),
                        (f"{word}2", round(conf - 0.25, 2), f"test-{script}-model"),
                    ]
                return [("noise", 0.18, f"test-{script}-model")]
        return []

    translit = IndicXlitTransliterator(
        custom_runner=lambda txt, k: ["जयपुर"] if txt.lower() == "jaipur" else ["इन"]
    )
    engine = MixedHandwritingEngine(transliterator=translit, word_ocr_runner=fake_runner)

    res = engine.recognize_words(
        [(wid, make_tagged_png_b64(wid)) for wid, _, _, _ in expected],
        lang_hint="auto",
    )

    assert res.lineText == "मैं यहाँ जाना चाहता हूँ in Jaipur"
    assert res.stored is False
    assert len(res.words) == 7
    assert [w.script for w in res.words] == ["hi", "hi", "hi", "hi", "hi", "en", "en"]
    for w in res.words:
        assert 1 <= len(w.candidates) <= 3
    assert res.words[-1].transliterationDevanagari == ["जयपुर"]


def test_hunspell_rescorer_never_overrides_high_confidence_word() -> None:
    """Acceptance: High-confidence (>= 0.85) prediction must NEVER be overwritten by Hunspell."""
    rescorer = BilingualHunspellRescorer()
    raw = [
        WordCandidate(text="WaimsBrand", script="en", confidence=0.91, source="trocr-base-handwritten-en"),
        WordCandidate(text="research", script="en", confidence=0.84, source="trocr-base-handwritten-en"),
    ]
    rescored = rescorer.rescore(raw)
    assert rescored[0].text == "WaimsBrand"
    assert rescored[0].confidence == 0.91
    assert rescored[0].dictionaryBoosted is False


def test_hunspell_rescorer_boosts_low_confidence_dictionary_candidate() -> None:
    """Low-confidence (< 0.85) candidates receive a Hunspell dictionary boost."""
    rescorer = BilingualHunspellRescorer()
    raw = [
        WordCandidate(text="rezeived", script="en", confidence=0.66, source="trocr-base-handwritten-en"),
        WordCandidate(text="received", script="en", confidence=0.62, source="trocr-base-handwritten-en"),
    ]
    rescored = rescorer.rescore(raw)
    assert rescored[0].text == "received"
    assert rescored[0].dictionaryBoosted is True
    assert rescored[0].confidence == pytest.approx(0.70, abs=1e-4)


def test_hunspell_rescorer_corrects_hindi_typo_when_low_confidence() -> None:
    rescorer = BilingualHunspellRescorer()
    raw = [
        WordCandidate(text="पुसतक", script="hi", confidence=0.60, source="indic-trocr-hi"),
    ]
    rescored = rescorer.rescore(raw)
    assert rescored[0].text == "पुस्तक"
    assert rescored[0].source == "hunspell_hi_IN"
    assert rescored[0].dictionaryBoosted is True


def test_engine_fails_closed_when_no_model_available() -> None:
    engine = MixedHandwritingEngine(word_ocr_runner=lambda _png, _script: [])
    with pytest.raises(HandwritingBackendUnavailableError):
        engine.recognize_words([("w1", make_tagged_png_b64("w1"))], lang_hint="auto")


def test_indicxlit_fails_closed_when_package_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    import builtins

    real_import = builtins.__import__

    def blocked_import(name, *args, **kwargs):
        if name.startswith("ai4bharat"):
            raise ImportError("ai4bharat not installed")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", blocked_import)
    xlit = IndicXlitTransliterator()
    with pytest.raises(TransliterationUnavailableError):
        xlit.transliterate("namaste", top_k=3)


def test_fastapi_routes_fail_closed_and_validate_png(monkeypatch: pytest.MonkeyPatch) -> None:
    client = TestClient(app)

    # Invalid PNG -> 400
    bad = client.post(
        "/handwriting/recognize-words",
        json={"words": [{"id": "w1", "imageBase64": base64.b64encode(b"not-a-png").decode("ascii")}]},
    )
    assert bad.status_code == 400

    # Missing backend -> 503
    from src.routes import handwriting as hw_routes

    monkeypatch.setattr(
        hw_routes,
        "default_mixed_handwriting_engine",
        MixedHandwritingEngine(word_ocr_runner=lambda _png, _script: []),
    )
    res_503 = client.post(
        "/handwriting/recognize-words",
        json={"words": [{"id": "w1", "imageBase64": make_tagged_png_b64("w1")}]},
    )
    assert res_503.status_code == 503


def test_benchmark_50_manifest_structure() -> None:
    manifest_path = Path(__file__).resolve().parents[1] / "data" / "handwriting_benchmark_50.json"
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    lines = data["lines"]
    assert len(lines) == 50
    hi = [x for x in lines if x["split"] == "hi"]
    en = [x for x in lines if x["split"] == "en"]
    mixed = [x for x in lines if x["split"] == "mixed"]
    assert len(hi) == 20
    assert len(en) == 15
    assert len(mixed) == 15
    assert any(x["groundTruth"] == "मैं यहाँ जाना चाहता हूँ in Jaipur" for x in mixed)
