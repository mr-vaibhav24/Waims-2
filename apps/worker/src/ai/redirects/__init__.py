from .mapping import TOP_50_LEGACY_REDIRECTS, sanitize_redirect_destination
from .resolver import resolve_legacy_redirect
from .telemetry import RedirectTelemetryManager

__all__ = [
    "TOP_50_LEGACY_REDIRECTS",
    "sanitize_redirect_destination",
    "resolve_legacy_redirect",
    "RedirectTelemetryManager",
]

