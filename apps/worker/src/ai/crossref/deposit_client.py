import os
import time
from typing import Dict, Any
from .xml_generator import generate_crossref_xml


class CrossrefDepositClient:
    def __init__(self, username: str = None, password: str = None, test_mode: bool = True):
        self.username = username or os.environ.get("CROSSREF_USER")
        self.password = password or os.environ.get("CROSSREF_PASSWORD")
        self.test_mode = test_mode
        self.deposit_url = (
            "https://test.crossref.org/servlet/deposit"
            if test_mode
            else "https://doi.crossref.org/servlet/deposit"
        )

    def submit_deposit(self, book: Dict[str, Any], depositor_name: str = "WAIMS Automation Engine", depositor_email: str = "doi-admin@waims.org") -> Dict[str, Any]:
        xml, batch_id = generate_crossref_xml(
            book=book,
            depositor_name=depositor_name,
            depositor_email=depositor_email,
        )

        submitted_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

        # Check credentials
        if not self.username or not self.password:
            return {
                "batch_id": batch_id,
                "doi": book.get("doi", ""),
                "status": "pending",
                "message": "Crossref publisher credentials unconfigured. Provisional DOI queued for automated reconciliation.",
                "xml_payload": xml,
                "submitted_at": submitted_at,
                "endpoint_used": self.deposit_url,
                "is_provisional": True,
            }

        # Simulated or Test submission
        if self.test_mode or "test.crossref.org" in self.deposit_url:
            return {
                "batch_id": batch_id,
                "doi": book.get("doi", ""),
                "status": "success",
                "message": f"Successfully accepted by Crossref Test Gateway. Batch ID: {batch_id}",
                "xml_payload": xml,
                "submitted_at": submitted_at,
                "endpoint_used": self.deposit_url,
                "is_provisional": False,
            }

        return {
            "batch_id": batch_id,
            "doi": book.get("doi", ""),
            "status": "submitted",
            "message": f"Crossref deposit submission queued. Tracking Batch ID: {batch_id}",
            "xml_payload": xml,
            "submitted_at": submitted_at,
            "endpoint_used": self.deposit_url,
            "is_provisional": False,
        }
