from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from ..ai.dpdp import (
    WorkerConsentManager,
    generate_breach_report,
    generate_principal_notification,
)

router = APIRouter(prefix="/ai/dpdp", tags=["dpdp"])
_manager = WorkerConsentManager()


class RecordConsentRequest(BaseModel):
    user_id: str
    purpose: str
    consented: bool = True
    ip: str = "127.0.0.1"
    notice_version: str = "v1.0-2026"
    parental_consent: bool = False


class CheckConsentRequest(BaseModel):
    user_id: str
    purpose: str


class BreachReportRequest(BaseModel):
    severity: str = "high"
    affected_count: int
    data_categories: List[str]
    containment_action: str
    remedial_measures: str
    dpo_sign_off: Optional[str] = None


class PrincipalNotificationRequest(BaseModel):
    principal_name: str
    incident_id: str
    compromised_categories: List[str]
    recommended_action: str


@router.post("/consent/record")
def record_consent_endpoint(req: RecordConsentRequest):
    """Records verifiable consent event under DPDP Act Section 6."""
    try:
        rec = _manager.record_consent(
            user_id=req.user_id,
            purpose=req.purpose,
            consented=req.consented,
            ip=req.ip,
            notice_version=req.notice_version,
            parental_consent=req.parental_consent,
        )
        return rec
    except Exception:
        raise HTTPException(status_code=500, detail="Consent recording failed")


@router.post("/consent/check")
def check_consent_endpoint(req: CheckConsentRequest):
    """Verifies whether active, unwithdrawn consent exists for specified purpose."""
    try:
        has_it = _manager.has_consent(req.user_id, req.purpose)
        return {
            "user_id": req.user_id,
            "purpose": req.purpose,
            "has_consent": has_it,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Consent check failed")


@router.post("/breach/report")
def generate_breach_report_endpoint(req: BreachReportRequest):
    """Generates statutory 72-hour incident report for DPBI and CERT-In."""
    try:
        kwargs = req.model_dump()
        if not kwargs.get("dpo_sign_off"):
            kwargs.pop("dpo_sign_off", None)
        report = generate_breach_report(**kwargs)
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="Breach report generation failed")


@router.post("/breach/notify-principal")
def generate_principal_notification_endpoint(req: PrincipalNotificationRequest):
    """Generates bilingual principal notification letter in English and Hindi."""
    try:
        letters = generate_principal_notification(
            principal_name=req.principal_name,
            incident_id=req.incident_id,
            compromised_categories=req.compromised_categories,
            recommended_action=req.recommended_action,
        )
        return letters
    except Exception:
        raise HTTPException(status_code=500, detail="Principal notification generation failed")

