import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.dpdp import (
    WorkerConsentManager,
    generate_breach_report,
    generate_principal_notification,
)

client = TestClient(app)


def test_worker_consent_manager():
    mgr = WorkerConsentManager("test_salt")
    rec = mgr.record_consent("u1", "ai_features", True, "127.0.0.1", parental_consent=False)
    assert rec["consented"] is True
    assert mgr.has_consent("u1", "ai_features") is True
    assert mgr.has_consent("u1", "analytics") is False

    withdrawn = mgr.record_consent("u1", "ai_features", False, "127.0.0.1")
    assert withdrawn["consented"] is False
    assert mgr.has_consent("u1", "ai_features") is False


def test_generate_breach_report():
    report = generate_breach_report(
        severity="high",
        affected_count=500,
        data_categories=["email", "name"],
        containment_action="Isolated infected container",
        remedial_measures="Enforced 2FA reset",
    )
    assert report["incident_id"].startswith("INC-2026-")
    assert report["dpbi_notified"] is True
    assert report["cert_in_notified"] is True
    assert report["users_notified"] is True


def test_generate_principal_notification():
    notices = generate_principal_notification(
        principal_name="Vaibhav Chordia",
        incident_id="INC-2026-AB12CD",
        compromised_categories=["Email address"],
        recommended_action="Reset password",
    )
    assert "Vaibhav Chordia" in notices["english"]
    assert "Digital Personal Data Protection Act, 2023" in notices["english"]
    assert "Vaibhav Chordia" in notices["hindi"]
    assert "डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023" in notices["hindi"]


def test_dpdp_fastapi_endpoints():
    # 1. Record consent
    resp = client.post("/ai/dpdp/consent/record", json={
        "user_id": "test_user_dpdp",
        "purpose": "ai_features",
        "consented": True,
        "ip": "203.0.113.42",
    })
    assert resp.status_code == 200
    assert resp.json()["consented"] is True

    # 2. Check consent
    resp = client.post("/ai/dpdp/consent/check", json={
        "user_id": "test_user_dpdp",
        "purpose": "ai_features",
    })
    assert resp.status_code == 200
    assert resp.json()["has_consent"] is True

    # 3. Breach report
    resp = client.post("/ai/dpdp/breach/report", json={
        "severity": "critical",
        "affected_count": 1200,
        "data_categories": ["password_hashes"],
        "containment_action": "Rotated pepper",
        "remedial_measures": "All sessions terminated",
    })
    assert resp.status_code == 200
    assert resp.json()["dpbi_notified"] is True

    # 4. Notify principal
    resp = client.post("/ai/dpdp/breach/notify-principal", json={
        "principal_name": "Dr. Somayaji",
        "incident_id": "INC-2026-XYZ999",
        "compromised_categories": ["Institutional email"],
        "recommended_action": "Log in and change password",
    })
    assert resp.status_code == 200
    assert "Dr. Somayaji" in resp.json()["english"]

