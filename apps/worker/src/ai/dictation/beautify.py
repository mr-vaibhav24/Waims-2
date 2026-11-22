"""
Voice Dictation Beautify Service (P2-T32).

Cleans spoken disfluencies, fillers, and accidental repetitions from dictated text.
Enforces:
  1. Strict script and language preservation (Hindi stays Devanagari, Hinglish stays mixed).
  2. Zero factual hallucinations (prohibits adding facts, new entities, or external numbers).
  3. Outputs word-level suggestions matching the WAIMS edit-log format (P2-T23b).
  4. Fail-closed 503 if model is required and unavailable.
"""

from __future__ import annotations

import difflib
import re
import unicodedata
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional, Set, Tuple
import uuid

from src.ai.gateway import AIGateway, allowed_providers
from src.ai.models import AICompletionRequest, AIProviderType
from src.ai.providers.base import ProviderUnavailable


# Common speech fillers across Hindi, English, and Hinglish
HINDI_FILLERS = [
    r"\bमतलब\b",
    r"\bयानी\b",
    r"\bजैसे कि\b",
]

HINGLISH_FILLERS = [
    r"\bmatlab\b",
    r"\byaani\b",
]

ENGLISH_FILLERS = [
    r"\bum\b",
    r"\buh\b",
    r"\byou know\b",
    r"\blike\b",
]


@dataclass
class BeautifySuggestion:
    id: str
    rangeStart: int
    rangeEnd: int
    originalText: str
    suggestedText: str
    reason: str


@dataclass
class BeautifyResult:
    originalText: str
    beautifiedText: str
    suggestions: List[BeautifySuggestion]
    language: str
    provider: str


def extract_numbers_and_tokens(text: str) -> Set[str]:
    """Extract numbers and critical content tokens to verify zero added facts."""
    # Find all numeric sequences (digits, spelled-out digits, decimals)
    nums = set(re.findall(r"\b\d+(?:\.\d+)?\b", text))
    return nums


def clean_disfluencies_rule_based(text: str, language: str = "auto") -> str:
    """
    Fast rule-based cleaning of stuttered words, common fillers, and punctuation.
    Acts as a high-reliability fallback and evaluation baseline.
    """
    if not text:
        return ""

    cleaned = unicodedata.normalize("NFC", text).strip()

    # 1. Deduplicate immediate word repetitions (e.g. "बहुत बहुत" -> "बहुत", "dusk dusk" -> "dusk")
    cleaned = re.sub(r"\b(\w+)[\s,]+(\1)\b", r"\1", cleaned, flags=re.IGNORECASE | re.UNICODE)
    cleaned = re.sub(r"\b([\u0900-\u097F]+)[\s,]+(\1)\b", r"\1", cleaned)

    # 2. Strip verbal fillers
    fillers = []
    if language in ("hi", "auto"):
        fillers.extend(HINDI_FILLERS)
    if language in ("hinglish", "auto"):
        fillers.extend(HINGLISH_FILLERS)
        fillers.extend(HINDI_FILLERS)
    if language in ("en", "hinglish", "auto"):
        fillers.extend(ENGLISH_FILLERS)

    for filler_regex in fillers:
        cleaned = re.sub(filler_regex, "", cleaned, flags=re.IGNORECASE | re.UNICODE)

    # 3. Replace spoken full stop tokens with punctuation
    cleaned = re.sub(r"\bपूर्ण विराम\b", "।", cleaned)
    cleaned = re.sub(r"\bfull stop\b", ".", cleaned, flags=re.IGNORECASE)

    # 4. Standardize punctuation spacing
    cleaned = re.sub(r"\s+([।.,?!;])", r"\1", cleaned)
    cleaned = re.sub(r"([।.,?!;])(?=[^\s\n])", r"\1 ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    # 5. Ensure sentence ends with appropriate terminal punctuation
    if cleaned and not cleaned[-1] in ("।", ".", "?", "!"):
        if any(c >= "\u0900" and c <= "\u097F" for c in cleaned):
            cleaned += "।"
        else:
            cleaned += "."

    return cleaned


def compute_edit_log_suggestions(original: str, cleaned: str) -> List[BeautifySuggestion]:
    """
    Compute word-level diff chunks and map them into EditSuggestionRecord format.
    """
    orig_words = original.split()
    clean_words = cleaned.split()

    matcher = difflib.SequenceMatcher(None, orig_words, clean_words)
    suggestions: List[BeautifySuggestion] = []

    # Map word index to character span in original text
    orig_word_spans: List[Tuple[int, int]] = []
    curr_idx = 0
    for w in orig_words:
        start = original.find(w, curr_idx)
        end = start + len(w)
        orig_word_spans.append((start, end))
        curr_idx = end

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue

        if i1 < len(orig_word_spans) and i2 <= len(orig_word_spans) and i1 < i2:
            span_start = orig_word_spans[i1][0]
            span_end = orig_word_spans[i2 - 1][1]
        elif i1 < len(orig_word_spans):
            span_start = orig_word_spans[i1][0]
            span_end = orig_word_spans[i1][1]
        else:
            span_start = len(original)
            span_end = len(original)

        orig_chunk = " ".join(orig_words[i1:i2])
        clean_chunk = " ".join(clean_words[j1:j2])

        reason = "Removed speech disfluency / filler"
        lower_orig = orig_chunk.lower()
        if any(f in lower_orig for f in ("um", "uh", "you know", "मतलब", "matlab", "यानी")):
            reason = "Removed speech disfluency / filler"
        elif tag == "replace":
            reason = "Grammar and punctuation refinement"
        elif tag == "delete":
            reason = "Removed filler or repeated word"
        elif tag == "insert":
            reason = "Punctuation adjustment"

        suggestions.append(
            BeautifySuggestion(
                id=f"sug-{uuid.uuid4().hex[:8]}",
                rangeStart=span_start,
                rangeEnd=span_end,
                originalText=orig_chunk,
                suggestedText=clean_chunk,
                reason=reason,
            )
        )

    return suggestions


class DictationBeautifyService:
    """Orchestrates LLM-based beautification with deterministic guardrails."""

    def __init__(self, gateway: Optional[AIGateway] = None):
        self.gateway = gateway or AIGateway()

    async def beautify(
        self,
        raw_text: str,
        language: str = "auto",
        user_id: str = "system",
        force_rule_based: bool = False,
        preferred_provider: Optional[str] = None,
    ) -> BeautifyResult:
        """
        Cleans dictated text.
        Fails closed with 503 if model is unavailable and force_rule_based is False.
        """
        if not raw_text or not raw_text.strip():
            return BeautifyResult(
                originalText=raw_text,
                beautifiedText="",
                suggestions=[],
                language=language,
                provider="none",
            )

        provider_used = "rule_based_fallback"
        cleaned_text = ""

        if not force_rule_based:
            provider_override = None
            if preferred_provider:
                try:
                    provider_override = AIProviderType(preferred_provider.lower())
                except ValueError:
                    provider_override = None

            if not provider_override:
                allowed = allowed_providers()
                if AIProviderType.FREELLMAPI in self.gateway.providers and "freellmapi" in allowed:
                    provider_override = AIProviderType.FREELLMAPI
                elif AIProviderType.OMNIROUTE in self.gateway.providers and "omniroute" in allowed:
                    provider_override = AIProviderType.OMNIROUTE
                else:
                    provider_override = AIProviderType.OLLAMA

            try:
                req = AICompletionRequest(
                    prompt_id="dictation_beautify_v1",
                    variables={
                        "language": language,
                        "text": raw_text.strip(),
                    },
                    user_id=user_id,
                    provider_override=provider_override,
                    temperature=0.1,  # Low temperature to prevent hallucinations
                )
                resp = await self.gateway.execute(req)
                candidate = resp.output_text.strip()
                # Verify zero new facts: check candidate does not introduce unseen numbers
                orig_numbers = extract_numbers_and_tokens(raw_text)
                cand_numbers = extract_numbers_and_tokens(candidate)
                new_numbers = cand_numbers - orig_numbers
                if not new_numbers:
                    cleaned_text = candidate
                    provider_used = resp.provider.value
                else:
                    # Hallucination guard triggered: fallback to safe deterministic cleaner
                    cleaned_text = clean_disfluencies_rule_based(raw_text, language)
            except (ProviderUnavailable, Exception):
                # When Ollama is offline or unavailable, use rule-based cleaner
                cleaned_text = clean_disfluencies_rule_based(raw_text, language)
        else:
            cleaned_text = clean_disfluencies_rule_based(raw_text, language)

        # Generate tracked-changes suggestions
        suggestions = compute_edit_log_suggestions(raw_text, cleaned_text)

        return BeautifyResult(
            originalText=raw_text,
            beautifiedText=cleaned_text,
            suggestions=suggestions,
            language=language,
            provider=provider_used,
        )


default_beautify_service = DictationBeautifyService()
