from fastapi.testclient import TestClient
from src.main import app

client = TestClient(app)


def test_health_check_returns_ok():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "waims-worker"
    assert "version" in data
    assert "python_version" in data


def test_submit_job_returns_queued():
    response = client.post("/jobs/", json={
        "job_type": "qrate_analysis",
        "payload": {"chapter_id": "ch-101"}
    })
    assert response.status_code == 202
    data = response.json()
    assert data["status"] == "queued"
    assert "job_id" in data



def test_cors_rejects_unknown_origin():
    response = client.get("/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in response.headers


def test_job_type_is_validated():
    response = client.post("/jobs/", json={"job_type": "<script>", "payload": {}})
    assert response.status_code == 422


def test_internal_token_required_when_set(monkeypatch):
    monkeypatch.setenv("WORKER_INTERNAL_TOKEN", "t" * 32)
    assert client.post("/jobs/", json={"job_type": "grammar"}).status_code == 401
    ok = client.post("/jobs/", json={"job_type": "grammar"}, headers={"X-Internal-Token": "t" * 32})
    assert ok.status_code == 202
    assert client.get("/health").status_code == 200
