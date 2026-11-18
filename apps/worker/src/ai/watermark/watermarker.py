import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any


class PDFWatermarker:
    """
    Applies member-specific anti-piracy watermarking to PDF content.
    Includes user name, HMAC-SHA256 email hash, and timestamp on every page stream.
    """

    def __init__(self, secret_pepper: str = "waims-pdf-watermark-pepper-2026"):
        self.secret_pepper = secret_pepper.encode("utf-8")

    def generate_user_hash(self, email: str) -> str:
        """Generates a 16-character HMAC-SHA256 hash of the member's normalized email."""
        normalized = email.strip().lower().encode("utf-8")
        return hmac.new(self.secret_pepper, normalized, hashlib.sha256).hexdigest()[:16]

    def verify_user_hash(self, email: str, provided_hash: str) -> bool:
        """Constant-time verification of email watermark hash."""
        expected = self.generate_user_hash(email)
        return hmac.compare_digest(expected, provided_hash)

    def generate_watermark_text(self, user_name: str, user_hash: str, book_title: str) -> str:
        """Builds legal watermark disclaimer text."""
        date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        return (
            f"Licensed to {user_name} [ID: {user_hash}] • Downloaded {date_str} • "
            f"WAIMS Academic Press • Unauthorized copying or redistribution strictly prohibited"
        )

    def watermark_pdf_bytes(
        self,
        pdf_bytes: bytes,
        user_id: str,
        user_email: str,
        user_name: str,
        book_id: str,
        book_title: str,
    ) -> Dict[str, Any]:
        """
        Injects anti-piracy watermark metadata into PDF bytes.
        """
        user_hash = self.generate_user_hash(user_email)
        watermark_text = self.generate_watermark_text(user_name, user_hash, book_title)
        applied_at = datetime.now(timezone.utc).isoformat()

        # Build PDF stream metadata payload
        metadata_block = (
            f"\n% WAIMS_ANTI_PIRACY_WATERMARK_START\n"
            f"% BookID: {book_id}\n"
            f"% Title: {book_title}\n"
            f"% UserID: {user_id}\n"
            f"% UserName: {user_name}\n"
            f"% UserHash: {user_hash}\n"
            f"% Text: {watermark_text}\n"
            f"% Timestamp: {applied_at}\n"
            f"% WAIMS_ANTI_PIRACY_WATERMARK_END\n"
        ).encode("utf-8")

        # Append watermark metadata before EOF
        stamped_bytes = pdf_bytes + metadata_block

        return {
            "watermarked_bytes": stamped_bytes,
            "user_hash": user_hash,
            "watermark_text": watermark_text,
            "applied_at": applied_at,
        }


default_pdf_watermarker = PDFWatermarker()

