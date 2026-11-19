"""
Spoken voice command recognizer for WAIMS editor dictation (P2-T31).

Commands are recognized ONLY when spoken alone (or isolated by pauses),
never when embedded inside normal conversational prose.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Optional

# Canonical voice command mapping
COMMAND_MAP = {
    # English commands
    "new paragraph": "new_paragraph",
    "full stop": "full_stop",
    "period": "full_stop",
    "comma": "comma",
    "question mark": "question_mark",
    "heading": "heading",
    "delete that": "delete_that",
    "undo": "undo",
    "stop dictation": "stop_dictation",
    # Hindi commands (Devanagari)
    "नया पैराग्राफ": "new_paragraph",
    "पूर्ण विराम": "full_stop",
    "अल्पविराम": "comma",
    "अल्प विराम": "comma",
    "प्रश्नचिह्न": "question_mark",
    "प्रश्न चिह्न": "question_mark",
    "शीर्षक": "heading",
    "हटाओ": "delete_that",
    "वापस": "undo",
    "बंद करो": "stop_dictation",
}


def normalize_command_text(text: str) -> str:
    """Normalize text by trimming, lowering Latin, and removing surrounding punctuation."""
    if not text:
        return ""
    text = unicodedata.normalize("NFC", text).strip().lower()
    # Strip boundary punctuation commonly added by STT (e.g. "Full stop.", "नया पैराग्राफ।")
    text = re.sub(r"^[।.,?!;:\"\'-]+|[।.,?!;:\"\'-]+$", "", text).strip()
    # Normalize internal spaces
    text = re.sub(r"\s+", " ", text)
    return text


def recognize_command(utterance_text: str) -> Optional[str]:
    """
    Check if the utterance represents a voice command spoken alone.
    Returns the canonical command name (e.g. 'new_paragraph'), or None if it is general text.
    """
    norm = normalize_command_text(utterance_text)
    if not norm:
        return None

    # Exact match only - commands must be spoken alone
    return COMMAND_MAP.get(norm)
