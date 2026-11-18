import base64
import pytest
from fastapi.testclient import TestClient

from src.main import app
from src.ai.handwriting.recognizer import (
    HandwritingBackendUnavailableError,
    HandwritingRecognitionResult,
    InvalidPngImageError,
    SelfHostedHandwritingRecognizer,
    decode_and_validate_png,
)
from src.routes import handwriting as handwriting_route

client = TestClient(app)

# Minimal valid 1x1 white PNG bytes
MINIMAL_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfeA\x89\x18\x02\x00\x00\x00\x00IEND\xaeB`\x82"
)
MINIMAL_PNG_B64 = base64.b64encode(MINIMAL_PNG).decode("ascii")


def test_decode_and_validate_png_rejects_non_png_and_oversized():
    assert decode_and_validate_png(MINIMAL_PNG_B64) == MINIMAL_PNG
    assert decode_and_validate_png(f"data:image/png;base64,{MINIMAL_PNG_B64}") == MINIMAL_PNG

    with pytest.raises(InvalidPngImageError):
        decode_and_validate_png(base64.b64encode(b"not a png").decode("ascii"))

    with pytest.raises(InvalidPngImageError):
        decode_and_validate_png("data:image/jpeg;base64,/9j/4AAQ")


def test_recognizer_fails_closed_when_no_backend_installed(monkeypatch):
    rec = SelfHostedHandwritingRecognizer(backend="auto", model_path="")
    monkeypatch.setattr(rec, "_run_tesseract_stdin", lambda _b, _l: None)
    with pytest.raises(HandwritingBackendUnavailableError):
        rec.recognize(MINIMAL_PNG_B64, "hi")


def test_handwriting_route_returns_503_when_model_unavailable(monkeypatch):
    handwriting_route._rate_hits.clear()
    monkeypatch.setattr(
        handwriting_route.default_handwriting_recognizer,
        "recognize",
        lambda _img, _lang: (_ for _ in ()).throw(HandwritingBackendUnavailableError("unavailable")),
    )
    res = client.post(
        "/handwriting/recognize",
        json={"image_base64": MINIMAL_PNG_B64, "lang": "hi"},
    )
    assert res.status_code == 503
    assert "unavailable" in res.json()["detail"].lower()


def test_handwriting_route_returns_devanagari_text_without_storing(monkeypatch):
    handwriting_route._rate_hits.clear()
    monkeypatch.setattr(
        handwriting_route.default_handwriting_recognizer,
        "recognize",
        lambda _img, lang: HandwritingRecognitionResult(
            text="अध्याय एक: विज्ञान का परिचय",
            lang=lang,
            engine="tesseract-lstm-hin",
            latency_ms=42,
            stored=False,
        ),
    )
    res = client.post(
        "/handwriting/recognize",
        json={"image_base64": MINIMAL_PNG_B64, "lang": "hi"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["text"] == "अध्याय एक: विज्ञान का परिचय"
    assert body["lang"] == "hi"
    assert body["stored"] is False


def test_handwriting_route_rejects_invalid_png_with_400():
    handwriting_route._rate_hits.clear()
    bad_b64 = base64.b64encode(b"plain-text-not-png").decode("ascii")
    res = client.post(
        "/handwriting/recognize",
        json={"image_base64": bad_b64, "lang": "hi"},
    )
    assert res.status_code == 400
