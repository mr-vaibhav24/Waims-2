"""LanguageTool client (QC addition, P2-T09).

The self-hosted LanguageTool server (docker-compose service `languagetool`, port 8010)
checks English. It is optional: when LANGUAGETOOL_URL is unset or the server is down,
the engine uses the built-in rules only and says so in the response (`engines`).
LanguageTool has no Hindi support, so Hindi always uses the built-in checker.
"""
import os
import uuid
from typing import Any, Dict, List, Optional

import httpx

TYPE_MAP = {
    "misspelling": "spelling",
    "grammar": "grammar",
    "typographical": "typography",
    "style": "style",
    "locale-violation": "spelling",
}


def languagetool_url() -> Optional[str]:
    url = os.getenv("LANGUAGETOOL_URL", "").strip().rstrip("/")
    return url or None


def check_english(text: str, timeout: float = 8.0) -> Optional[List[Dict[str, Any]]]:
    """Returns issues, or None when LanguageTool is not configured / not reachable."""
    base = languagetool_url()
    if not base:
        return None
    try:
        res = httpx.post(
            f"{base}/v2/check",
            data={"text": text, "language": "en-US", "level": "picky"},
            timeout=timeout,
        )
        res.raise_for_status()
        matches = res.json().get("matches", [])
    except (httpx.HTTPError, ValueError):
        return None

    issues: List[Dict[str, Any]] = []
    for m in matches:
        offset, length = int(m.get("offset", 0)), int(m.get("length", 0))
        if length <= 0:
            continue
        rule = m.get("rule", {})
        issue_type = TYPE_MAP.get(rule.get("issueType", ""), "grammar")
        issues.append({
            "id": f"lt_en_{uuid.uuid4().hex[:8]}",
            "message": str(m.get("message", ""))[:500],
            "shortMessage": str(m.get("shortMessage") or rule.get("description", ""))[:120],
            "offset": offset,
            "length": length,
            "type": issue_type,
            "severity": "error" if issue_type in ("spelling", "grammar") else "warning",
            "ruleId": f"LT_{rule.get('id', 'UNKNOWN')}",
            "replacements": [r.get("value", "") for r in m.get("replacements", [])[:5]],
            "context": {
                "text": text[max(0, offset - 15):min(len(text), offset + length + 15)],
                "offset": offset,
                "length": length,
            },
            "language": "en",
        })
    return issues
