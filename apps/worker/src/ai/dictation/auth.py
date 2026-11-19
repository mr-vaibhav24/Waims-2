"""
Token validation and concurrency rate-limiting for streaming dictation (P2-T31).
"""

from __future__ import annotations

import hmac
import hashlib
import os
import time
from typing import Dict, Optional, Tuple


def get_dictation_signing_secret() -> str:
    return (
        os.getenv("DICTATION_SIGNING_SECRET")
        or os.getenv("WORKER_INTERNAL_TOKEN")
        or "dev-waims-dictation-secret-salt-32chars-min!"
    )


class DictationAuthService:
    """Manages short-lived cryptographic dictation tokens and active stream limits."""

    def __init__(self, max_concurrent_streams_per_user: int = 5):
        self.max_concurrent = max_concurrent_streams_per_user
        self.active_user_streams: Dict[str, int] = {}

    def verify_token(self, token: str) -> Tuple[bool, Optional[str], Optional[str], str]:
        """
        Verify the format: <userId>:<projectId>:<expiresAtMs>:<signature>
        Returns: (is_valid, user_id, project_id, error_reason)
        """
        if not token or not isinstance(token, str):
            return False, None, None, "Missing token"

        parts = token.split(":")
        if len(parts) != 4:
            return False, None, None, "Malformed token format"

        user_id, project_id, expires_str, provided_sig = parts
        try:
            expires_at_ms = int(expires_str)
        except ValueError:
            return False, None, None, "Invalid expiration timestamp"

        secret = get_dictation_signing_secret().encode("utf-8")
        data = f"{user_id}:{project_id}:{expires_at_ms}".encode("utf-8")
        expected_sig = hmac.new(secret, data, hashlib.sha256).hexdigest()

        if not hmac.compare_digest(provided_sig, expected_sig):
            return False, None, None, "Invalid cryptographic signature"

        now_ms = int(time.time() * 1000)
        if now_ms > expires_at_ms:
            return False, user_id, project_id, "Token expired"

        return True, user_id, project_id, ""

    def acquire_stream(self, user_id: str) -> bool:
        """Rate limit: enforce maximum concurrent streams per author."""
        current = self.active_user_streams.get(user_id, 0)
        if current >= self.max_concurrent:
            return False
        self.active_user_streams[user_id] = current + 1
        return True

    def release_stream(self, user_id: str) -> None:
        """Release an active concurrency slot on disconnect."""
        current = self.active_user_streams.get(user_id, 0)
        if current <= 1:
            self.active_user_streams.pop(user_id, None)
        else:
            self.active_user_streams[user_id] = current - 1


# Default singleton instance
default_dictation_auth = DictationAuthService()
