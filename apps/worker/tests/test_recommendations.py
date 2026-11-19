import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.recommendations import (
    compute_more_like_this,
    compute_co_author_recs,
    compute_for_you_feed,
    assign_variant,
    ABFramework,
    RecommendationsService,
)
import hashlib
import math
import re


def compute_dense_embedding(text: str, dim: int = 64) -> list[float]:
    vec = [0.0] * dim
    for tok in re.findall(r"[a-zA-Z0-9\u0900-\u097F]+", text.lower()):
        idx = int(hashlib.sha256(tok.encode("utf-8")).hexdigest()[:8], 16) % dim
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]

client = TestClient(app)

# Fixtures
solar_book = {
    "book_id": "book-solar",
    "title": "Renewable Solar Energy Systems",
    "subtitle": "Photovoltaic Design",
    "author_id": "auth-01",
    "author_name": "Dr. Ramesh Sharma",
    "co_author_ids": ["auth-co-01"],
    "theme": "Energy Engineering",
    "embedding": compute_dense_embedding("solar photovoltaic energy grid integration clean power renewable"),
    "status": "published",
    "ai_opt_in": True,
}

wind_book = {
    "book_id": "book-wind",
    "title": "Wind Turbines & Microgrids",
    "author_id": "auth-co-01",
    "author_name": "Dr. Ananya Roy",
    "theme": "Energy Engineering",
    "embedding": compute_dense_embedding("wind turbine aerodynamic energy microgrid renewable power generator"),
    "status": "published",
    "ai_opt_in": True,
}

astronomy_book = {
    "book_id": "book-astronomy",
    "title": "Vedic Astronomy and Ephemerides",
    "author_id": "auth-02",
    "author_name": "Prof. K. S. Somayaji",
    "theme": "Ancient Sciences",
    "embedding": compute_dense_embedding("vedic astronomy planetary orbits celestial mathematics eclipse"),
    "status": "published",
    "ai_opt_in": True,
    "editorial_spotlight": True,
}

draft_book = {
    "book_id": "book-draft",
    "title": "Unpublished Quantum Computing Manuscript",
    "author_id": "auth-03",
    "author_name": "Secret Author",
    "theme": "Computer Science",
    "embedding": compute_dense_embedding("quantum computing qubits entanglement"),
    "status": "draft",
    "ai_opt_in": True,
}

opted_out_book = {
    "book_id": "book-opted-out",
    "title": "Proprietary Solar Battery Patents",
    "author_id": "auth-01",
    "author_name": "Dr. Ramesh Sharma",
    "theme": "Energy Engineering",
    "embedding": compute_dense_embedding("solar battery lithium storage proprietary patent"),
    "status": "published",
    "ai_opt_in": False,
}

test_catalog = [solar_book, wind_book, astronomy_book, draft_book, opted_out_book]


def test_content_recs_more_like_this():
    recs = compute_more_like_this(solar_book, test_catalog, limit=5)
    assert len(recs) > 0
    assert recs[0]["book_id"] == "book-wind"
    assert recs[0]["rec_type"] == "more_like_this"
    assert recs[0]["score"] > 0.3

    # Excludes unpublished and opted-out titles
    rec_ids = [r["book_id"] for r in recs]
    assert "book-draft" not in rec_ids
    assert "book-opted-out" not in rec_ids


def test_co_author_recommendations():
    recs = compute_co_author_recs(solar_book, test_catalog, limit=5)
    assert len(recs) > 0
    assert recs[0]["book_id"] == "book-wind"
    assert recs[0]["author_name"] == "Dr. Ananya Roy"
    assert recs[0]["rec_type"] == "co_author"


def test_cold_start_fallback_with_editorial_spotlight():
    feed, is_cold = compute_for_you_feed(
        catalog=test_catalog,
        user_signals=[],
        limit=3,
    )
    assert is_cold
    assert len(feed) > 0
    assert any(item["is_editorial"] for item in feed)
    assert all(item["book_id"] not in ("book-draft", "book-opted-out") for item in feed)


def test_personalized_feed_from_reading_signals():
    signals = [
        {"book_id": "book-solar", "reading_minutes": 60, "chapters_completed": 4, "liked": True},
        {"book_id": "book-solar", "reading_minutes": 30, "chapters_completed": 2},
    ]
    feed, is_cold = compute_for_you_feed(
        catalog=test_catalog,
        user_signals=signals,
        limit=3,
    )
    assert not is_cold
    assert any(item["book_id"] == "book-wind" for item in feed)


def test_dpdp_privacy_consent_enforcement():
    signals = [
        {"book_id": "book-solar", "reading_minutes": 90, "chapters_completed": 5, "liked": True},
        {"book_id": "book-wind", "reading_minutes": 60, "chapters_completed": 3, "liked": True},
    ]
    # When user opts out of DPDP tracking
    feed, is_cold = compute_for_you_feed(
        catalog=test_catalog,
        user_signals=signals,
        dpdp_consent=False,
        limit=3,
    )
    assert is_cold
    assert any(item["rec_type"] == "editorial" for item in feed)


def test_ab_framework_and_ctr():
    v1 = assign_variant("user-777")
    v2 = assign_variant("user-777")
    assert v1 == v2

    ab = ABFramework()
    for _ in range(50):
        ab.log_event({"event_type": "impression", "book_id": "book-solar", "variant": "variant_A"})
    for _ in range(10):
        ab.log_event({"event_type": "click", "book_id": "book-solar", "variant": "variant_A"})

    stats = ab.get_stats()
    assert stats["variantA"]["impressions"] == 50
    assert stats["variantA"]["clicks"] == 10
    assert stats["variantA"]["ctr"] == 0.2
    assert stats["total_events"] == 60


def test_recommendation_api_endpoints():
    # 1. Feed endpoint
    r_feed = client.post("/ai/recommendations/feed", json={"limit": 4})
    assert r_feed.status_code == 200
    feed_data = r_feed.json()
    assert "items" in feed_data
    assert "variant" in feed_data
    # Honest empty state when the catalogue has no data (R3: no invented items)
    assert isinstance(feed_data["items"], list)

    # 2. More-like-this endpoint
    r_mlt = client.post("/ai/recommendations/more-like-this", json={"book_id": "book-vedic-astronomy", "limit": 3})
    assert r_mlt.status_code == 200
    mlt_data = r_mlt.json()
    assert "items" in mlt_data

    # 3. Track endpoint
    r_trk = client.post("/ai/recommendations/track", json={
        "event_type": "impression",
        "book_id": "book-vedic-astronomy",
        "variant": "variant_A",
        "position": 0,
    })
    assert r_trk.status_code == 200
    assert r_trk.json().get("status") == "recorded"

    # 4. Admin stats endpoint
    r_adm = client.get("/ai/recommendations/admin/stats")
    assert r_adm.status_code == 200
    adm_data = r_adm.json()
    assert "variantA" in adm_data
    assert "variantB" in adm_data
