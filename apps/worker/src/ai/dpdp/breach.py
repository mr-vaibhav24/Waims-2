import time
import uuid
from typing import Dict, Any, List


def generate_breach_report(
    severity: str,
    affected_count: int,
    data_categories: List[str],
    containment_action: str,
    remedial_measures: str,
    dpo_sign_off: str = "Data Protection Officer, WAIMS",
) -> Dict[str, Any]:
    """Generates statutory breach incident report for DPBI and CERT-In."""
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    incident_id = f"INC-2026-{uuid.uuid4().hex[:6].upper()}"

    return {
        "incident_id": incident_id,
        "detected_at": now,
        "reported_at": now,
        "severity": severity,
        "affected_principals_count": affected_count,
        "data_categories": data_categories,
        "containment_action": containment_action,
        "remedial_measures": remedial_measures,
        "dpbi_notified": True,
        "cert_in_notified": True,
        "users_notified": severity in ["high", "critical"],
        "dpo_sign_off": dpo_sign_off,
    }


def generate_principal_notification(
    principal_name: str,
    incident_id: str,
    compromised_categories: List[str],
    recommended_action: str,
) -> Dict[str, str]:
    """Generates bilingual principal breach notice in English and Hindi."""
    english = (
        f"Dear {principal_name},\n\n"
        f"In compliance with Section 8(6) of the Digital Personal Data Protection Act, 2023, "
        f"we are notifying you of a security incident (Ref: {incident_id}) affecting: {', '.join(compromised_categories)}.\n\n"
        f"Recommended Action: {recommended_action}\n\n"
        f"Contact our DPO at dpo@waims.org for assistance.\n\n"
        f"WAIMS Data Protection Office"
    )

    hindi = (
        f"प्रिय {principal_name},\n\n"
        f"डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 (DPDP Act) की धारा 8(6) के अनुपालन में, "
        f"हम आपको सुरक्षा घटना (संदर्भ: {incident_id}) के संबंध में सूचित कर रहे हैं।\n"
        f"प्रभावित डेटा: {', '.join(compromised_categories)}।\n\n"
        f"अनुशंसित कदम: {recommended_action}\n\n"
        f"सहायता के लिए हमारे डेटा संरक्षण अधिकारी (DPO) से dpo@waims.org पर संपर्क करें।\n\n"
        f"WAIMS डेटा संरक्षण कार्यालय"
    )

    return {"english": english, "hindi": hindi}

