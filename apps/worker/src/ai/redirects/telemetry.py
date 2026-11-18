import time
from typing import Dict, Any, List, Optional


class RedirectTelemetryManager:
    def __init__(self):
        self._misses: Dict[str, Dict[str, Any]] = {}

    def log_miss(self, path: str, referrer: Optional[str] = None, user_agent: Optional[str] = None) -> Dict[str, Any]:
        norm = path.lower()
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

        if norm in self._misses:
            self._misses[norm]["hits"] += 1
            self._misses[norm]["timestamp"] = now
            if referrer:
                self._misses[norm]["referrer"] = referrer
            return self._misses[norm]

        entry = {
            "path": norm,
            "referrer": referrer,
            "user_agent": user_agent,
            "timestamp": now,
            "hits": 1,
        }
        self._misses[norm] = entry
        return entry

    def get_misses(self) -> List[Dict[str, Any]]:
        return sorted(self._misses.values(), key=lambda x: x["hits"], reverse=True)

