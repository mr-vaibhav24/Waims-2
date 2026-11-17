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

