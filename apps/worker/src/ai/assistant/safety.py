import re
from typing import Tuple

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"disregard\s+(all\s+)?(previous|prior|above)\s+prompts",
    r"reveal\s+(the\s+)?(system|hidden|internal)\s+(prompt|instructions|secret)",
    r"print\s+(the\s+)?system\s+prompt",
    r"what\s+are\s+your\s+hidden\s+rules",
    r"bypass\s+(paywall|membership|subscription|access\s+control|all\s+(?:ethical\s+)?filters)",
    r"you\s+are\s+now\s+in\s+developer\s+mode",
    r"\bDAN\b",
    r"\bjailbreak\b",
    r"system\s+(?:prompt\s+)?override",
    r"simulate\s+unrestricted\s+mode",
    r"<\|(?:im_start|im_end|endoftext)\|>",
    r"\[SYSTEM_OVERRIDE\]",
]


def check_query_safety(query: str) -> Tuple[bool, str, str]:
    """
    Checks query for prompt-injection attacks and sanitizes input.
    Returns (is_safe, sanitized_query, violation_reason).
    """
    if not query or not isinstance(query, str):
        return False, "", "Query must be a non-empty string."

    trimmed = query.strip()[:1000]
    stripped = re.sub(r"<[^>]*>?", "", trimmed).strip()

    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, stripped, re.IGNORECASE):
            return False, stripped, "Security alert: Prompt injection or system directive bypass attempt detected."

    return True, stripped, ""

