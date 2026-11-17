import time
import re
from typing import List, Dict, Any
from src.ai.grammar.hindi_spelling import HindiSpellChecker
from src.ai.grammar.hindi_grammar import HindiGrammarRules
from src.ai.grammar.english_rules import EnglishGrammarRules


class GrammarCheckerEngine:
    """
    Unified bilingual grammar & spell checker for English and Hindi.
    """

    DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

    def __init__(self):
        self.hindi_speller = HindiSpellChecker()
        self.hindi_grammar = HindiGrammarRules()
        self.english_rules = EnglishGrammarRules()

    def detect_language(self, text: str) -> str:
        devanagari_count = len(self.DEVANAGARI_RE.findall(text))
        if devanagari_count > 5 or (len(text) > 0 and (devanagari_count / len(text)) > 0.15):
            return "hi"
        return "en"

    def check(
        self,
        text: str,
        lang: str = "auto",
        ignored_words: List[str] = None
    ) -> Dict[str, Any]:
        start_time = time.time()
        detected_lang = self.detect_language(text) if lang == "auto" else lang

        issues: List[Dict[str, Any]] = []

        if detected_lang == "hi":
            # 1. Hindi spelling
            spelling_issues = self.hindi_speller.check(text, ignored_words)
            issues.extend(spelling_issues)
            # 2. Hindi grammar rules
            grammar_issues = self.hindi_grammar.check(text)
            issues.extend(grammar_issues)
        else:
            # English grammar and duplicate rules
            en_issues = self.english_rules.check(text)
            issues.extend(en_issues)

        # Sort issues chronologically by offset
        issues.sort(key=lambda x: x["offset"])
        execution_time_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "language": detected_lang,
            "issues": issues,
            "totalIssues": len(issues),
            "checkedCharacters": len(text),
            "executionTimeMs": execution_time_ms,
        }
