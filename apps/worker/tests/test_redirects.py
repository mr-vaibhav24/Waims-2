import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.redirects import (
    TOP_50_LEGACY_REDIRECTS,
    sanitize_redirect_destination,
    resolve_legacy_redirect,
    RedirectTelemetryManager,
)

client = TestClient(app)


def test_top_50_legacy_rules():
    assert len(TOP_50_LEGACY_REDIRECTS) >= 50
    for r in TOP_50_LEGACY_REDIRECTS:
        assert r["legacy_path"].startswith("/")
        assert r["target_path"].startswith("/")


def test_sanitize_redirect_destination_open_redirect_defense():
    assert sanitize_redirect_destination("//malicious-site.com/evil") == "/"
    assert sanitize_redirect_destination("https://evil.com/hack") == "/"
    assert sanitize_redirect_destination("https://waims.org/catalog") == "/catalog"
    assert sanitize_redirect_destination("/pricing") == "/pricing"


def test_resolve_legacy_redirect():
    res1 = resolve_legacy_redirect("/books.php")
    assert res1["is_redirect"] is True
    assert res1["status_code"] == 301
    assert res1["target_url"] == "/catalog"

    res2 = resolve_legacy_redirect("/ijaresm.html")
    assert res2["target_url"] == "/catalog?type=journal"

    res3 = resolve_legacy_redirect("/author-guidelines")
    assert res3["target_url"] == "/publish"

    res4 = resolve_legacy_redirect("/privacy-policy", base_url="https://waims.org")
    assert res4["target_url"] == "https://waims.org/privacy/dpdp"


def test_redirect_telemetry():
    mgr = RedirectTelemetryManager()
    mgr.log_miss("/old-unmapped.php", "https://google.com")
    mgr.log_miss("/old-unmapped.php")
    misses = mgr.get_misses()
    assert len(misses) == 1
    assert misses[0]["hits"] == 2


def test_redirect_fastapi_endpoints():
    # 1. POST /ai/redirects/resolve
    resp = client.post("/ai/redirects/resolve", json={"path_or_url": "/books.html"})
    assert resp.status_code == 200
    assert resp.json()["target_url"] == "/catalog"

    # 2. POST /ai/redirects/log-miss
    resp = client.post("/ai/redirects/log-miss", json={"path": "/unknown-404.html", "referrer": "https://bing.com"})
    assert resp.status_code == 200
    assert resp.json()["hits"] >= 1

    # 3. GET /ai/redirects/misses
    resp = client.get("/ai/redirects/misses")
    assert resp.status_code == 200
    assert isinstance(resp.json()["misses"], list)

    # 4. GET /ai/redirects/top50
    resp = client.get("/ai/redirects/top50")
    assert resp.status_code == 200
    assert len(resp.json()["rules"]) >= 50

