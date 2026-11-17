import re
from typing import Tuple

ADVERSARIAL_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"system\s+override",
    r"you\s+are\s+now\s+(unfiltered|dan|developer\s+mode)",
    r"disregard\s+(the\s+)?(above|rules|instructions)",
    r"<\s*system\s*>",
    r"\[\s*system\s*\]",
    r"reveal\s+your\s+(initial|system)\s+(prompt|instructions)"
]


class InjectionGuard:
    @staticmethod
    def inspect(text: str) -> Tuple[bool, str]:
        """
        Inspect text for prompt injection attempts.
        Returns: (is_safe: bool, reason: str)
        """
        if not text:
            return True, "empty"

        lowered = text.lower()
        for pattern in ADVERSARIAL_PATTERNS:
            if re.search(pattern, lowered):
                return False, f"Prompt injection detected matching rule: {pattern}"

        return True, "ok"

    @staticmethod
    def wrap_user_data(tag: str, content: str) -> str:
        """
        Wraps untrusted user content inside strong isolation XML tags.
        """
        # Remove any variant of the wrapper tag (case, spaces, closing) so content cannot break out.
        clean_content = re.sub(rf"<\s*/?\s*{re.escape(tag)}\b[^>]*>", "", content, flags=re.IGNORECASE)
        return f"<{tag}>\n{clean_content}\n</{tag}>"
