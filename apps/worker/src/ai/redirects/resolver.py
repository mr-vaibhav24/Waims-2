from urllib.parse import urlparse
from typing import Dict, Any, Optional
from .mapping import TOP_50_LEGACY_REDIRECTS, sanitize_redirect_destination


def resolve_legacy_redirect(
    input_path_or_url: str,
    host: Optional[str] = None,
    base_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Resolves legacy waims.co.in path to WAIMS 2.0 path."""
    h = (host or "").lower()
    is_legacy_host = h in ["waims.co.in", "www.waims.co.in"]

    raw_path = input_path_or_url
    if raw_path.startswith("http://") or raw_path.startswith("https://"):
        try:
            parsed = urlparse(raw_path)
            raw_path = parsed.path + (f"?{parsed.query}" if parsed.query else "")
        except Exception:
            raw_path = "/"

    pathname = raw_path.split("?")[0] if "?" in raw_path else raw_path
    normalized = (pathname or "/").lower()
    if len(normalized) > 1 and normalized.endswith("/"):
        normalized = normalized[:-1]

    # Search rule
    for r in TOP_50_LEGACY_REDIRECTS:
        if r["legacy_path"] == normalized:
            safe = sanitize_redirect_destination(r["target_path"])
            target = f"{base_url.rstrip('/')}{safe}" if base_url else safe
            return {
                "is_redirect": True,
                "status_code": 301,
                "target_url": target,
                "matched_rule": r["legacy_path"],
            }

    if is_legacy_host:
        safe = sanitize_redirect_destination(normalized)
        target = f"{base_url.rstrip('/')}{safe}" if base_url else safe
        return {
            "is_redirect": True,
            "status_code": 301,
            "target_url": target,
            "matched_rule": "legacy_host_fallback",
        }

    return {
        "is_redirect": False,
        "status_code": 301,
        "target_url": None,
        "matched_rule": None,
    }

