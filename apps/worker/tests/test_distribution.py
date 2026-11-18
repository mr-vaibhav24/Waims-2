import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.distribution import (
    calculate_pod_spine,
    validate_pod_specifications,
    generate_onix3_xml,
    verify_spoken_ai_disclosure,
    evaluate_audio_distribution_eligibility,
    escape_xml,
)

client = TestClient(app)

SAMPLE_ONIX_PRODUCT = {
    "record_reference": "waims-vedic-astronomy-vol1",
    "isbn13": "9781601420015",
    "title": "Foundations of Vedic Astronomy & Mathematics",
    "subtitle": "Surya Siddhanta & Aryabhata Commentary",
    "contributors": [
        {
            "sequence": "first",
            "role": "author",
            "name": "Somayaji, K. S.",
            "biography": "Professor of Ancient Astronomy and Mathematical Sciences.",
        }
    ],
    "publication_date": "20260315",
    "publisher": "WAIMS Academic Press",
    "subject_code_bisac": "SCI004000",
    "subject_code_thema": "PBD",
    "description": "Comprehensive critical analysis of classical Indian astronomical calculations.",
    "price_inr": 899.0,
    "price_usd": 24.99,
    "language": "en",
    "product_form": "EA",
}


def test_calculate_pod_spine():
    calc = calculate_pod_spine(200, trim_size="royal_octavo", paper_type="cream_70gsm")
    assert calc["page_count"] == 200
    assert calc["spine_width_mm"] == 11.0
    assert calc["trim_width_mm"] == 156
    assert calc["full_cover_width_mm"] == 329.35
    assert calc["full_cover_height_mm"] == 240.35

    with pytest.raises(ValueError, match="Minimum page count"):
        calculate_pod_spine(18)


def test_validate_pod_specifications():
    valid = validate_pod_specifications(160, interior_dpi=300, cover_dpi=300)
    assert valid["is_valid"] is True
    assert len(valid["errors"]) == 0

    invalid = validate_pod_specifications(160, interior_dpi=200, cover_dpi=300)
    assert invalid["is_valid"] is False
    assert any("below the mandatory 300 DPI" in e for e in invalid["errors"])


def test_generate_onix3_xml():
    xml = generate_onix3_xml(SAMPLE_ONIX_PRODUCT)
    assert '<?xml version="1.0" encoding="UTF-8"?>' in xml
    assert '<ONIXMessage release="3.0"' in xml
    assert "<IDValue>9781601420015</IDValue>" in xml
    assert "<TitleText>Foundations of Vedic Astronomy &amp; Mathematics</TitleText>" in xml
    assert "<PersonName>Somayaji, K. S.</PersonName>" in xml
    assert "<PriceAmount>899.00</PriceAmount>" in xml
    assert "<CurrencyCode>INR</CurrencyCode>" in xml


def test_audio_policy_and_audible_exclusion():
    # Verify spoken disclosure check
    assert verify_spoken_ai_disclosure("This audiobook was generated using WAIMS AI narration technology.") is True
    assert verify_spoken_ai_disclosure("Standard opening without disclosure.") is False

    # AI narration: Audible MUST be ineligible
    ai_eval = evaluate_audio_distribution_eligibility("ai_generated", spoken_disclosure_verified=True)
    assert ai_eval["audible"]["eligible"] is False
    assert "Audible policy strictly requires 100% human-performed narration" in ai_eval["audible"]["reason"]
    assert ai_eval["google_play_audio"]["eligible"] is True
    assert ai_eval["spotify"]["eligible"] is True
    assert ai_eval["kobo"]["eligible"] is True

    # Human narration: Audible eligible
    human_eval = evaluate_audio_distribution_eligibility("human_recorded", spoken_disclosure_verified=False)
    assert human_eval["audible"]["eligible"] is True
    assert human_eval["google_play_audio"]["eligible"] is True


def test_distribution_fastapi_endpoints():
    # 1. POD Spine
    resp = client.post("/ai/distribution/pod/calculate-spine", json={"page_count": 180, "trim_size": "royal_octavo"})
    assert resp.status_code == 200
    assert resp.json()["spine_width_mm"] > 0

    # 2. POD Validate
    resp = client.post("/ai/distribution/pod/validate", json={"page_count": 180, "interior_dpi": 300})
    assert resp.status_code == 200
    assert resp.json()["is_valid"] is True

    # 3. ONIX Ebook
    resp = client.post("/ai/distribution/ebook/generate-onix", json=SAMPLE_ONIX_PRODUCT)
    assert resp.status_code == 200
    assert "<ONIXMessage release=\"3.0\"" in resp.json()["xml_payload"]

    # 4. Audio Eligibility
    resp = client.post("/ai/distribution/audio/evaluate-eligibility", json={
        "narration_type": "ai_generated",
        "lead_transcript": "This audiobook was generated using WAIMS AI narration technology."
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["spoken_disclosure_verified"] is True
    assert data["channels"]["audible"]["eligible"] is False
    assert data["channels"]["google_play_audio"]["eligible"] is True

