import hashlib
import time
from typing import Dict, Any, List, Optional


class WorkerConsentManager:
    def __init__(self, salt: str = "waims_dpdp_worker_salt_2026"):
        self.salt = salt
        self._consents: Dict[str, List[Dict[str, Any]]] = {}

    def hash_ip(self, ip: str) -> str:
        return hashlib.sha256((ip + self.salt).encode("utf-8")).hexdigest()[:16]

    def record_consent(
        self,
        user_id: str,
        purpose: str,
        consented: bool,
        ip: str,
        notice_version: str = "v1.0-2026",
        parental_consent: bool = False,
    ) -> Dict[str, Any]:
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        record = {
            "id": f"cons_{int(time.time()*1000)}",
            "user_id": user_id,
            "purpose": purpose,
            "consented": consented,
            "timestamp": now,
            "ip_address_hash": self.hash_ip(ip),
            "notice_version": notice_version,
            "parental_consent": parental_consent,
            "withdrawn_at": None if consented else now,
        }
        existing = [c for c in self._consents.get(user_id, []) if c["purpose"] != purpose]
        existing.append(record)
        self._consents[user_id] = existing
        return record

    def has_consent(self, user_id: str, purpose: str) -> bool:
        for c in self._consents.get(user_id, []):
            if c["purpose"] == purpose and c["consented"] and not c["withdrawn_at"]:
                return True
        return False

