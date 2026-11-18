import base64
import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.watermark import PDFWatermarker, default_pdf_watermarker

client = TestClient(app)


def test_pdf_watermarker_hash_and_text():
    watermarker = PDFWatermarker()
    email = "prof.sharma@du.ac.in"
    user_hash = watermarker.generate_user_hash(email)
    assert len(user_hash) == 16
    assert watermarker.verify_user_hash(email, user_hash) is True
    assert watermarker.verify_user_hash("attacker@evil.com", user_hash) is False

    text = watermarker.generate_watermark_text("Prof. Sharma", user_hash, "Indian Logic")
    assert "Prof. Sharma" in text
    assert user_hash in text
    assert "WAIMS Academic Press" in text


def test_watermark_pdf_bytes():
    dummy_pdf = b"%PDF-1.4\n1 0 obj\n<< /Title (Test) >>\nendobj\n%%EOF"
    res = default_pdf_watermarker.watermark_pdf_bytes(
        pdf_bytes=dummy_pdf,
        user_id="user-123",
        user_email="dr.verma@iitb.ac.in",
        user_name="Dr. Verma",
        book_id="book-quantum",
        book_title="Quantum Computing",
    )

    assert len(res["watermarked_bytes"]) > len(dummy_pdf)
    assert b"WAIMS_ANTI_PIRACY_WATERMARK_START" in res["watermarked_bytes"]
    assert b"Dr. Verma" in res["watermarked_bytes"]
    assert res["user_hash"].encode("utf-8") in res["watermarked_bytes"]


def test_watermark_route():
    dummy_pdf = b"%PDF-1.4\nsample pdf content\n%%EOF"
    b64 = base64.b64encode(dummy_pdf).decode("utf-8")

    response = client.post(
        "/ai/watermark/pdf",
        json={
            "user_id": "usr-999",
            "user_email": "scholar@jnu.ac.in",
            "user_name": "Scholar Scholar",
            "book_id": "book-hist",
            "book_title": "Medieval Inscriptions",
            "pdf_base64": b64,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert "watermarked_pdf_base64" in data
    assert len(data["user_hash"]) == 16
    assert "Scholar Scholar" in data["watermark_text"]

    decoded = base64.b64decode(data["watermarked_pdf_base64"])
    assert b"Medieval Inscriptions" in decoded
