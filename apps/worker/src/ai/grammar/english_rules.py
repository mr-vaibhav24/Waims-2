import re
import uuid
from typing import List, Dict, Any


class EnglishGrammarRules:
    """
    Self-contained rule engine for English academic writing, checking:
    - Subject-verb agreement
    - Duplicate contiguous words ("the the")
    - Typography & punctuation
    - Style warnings (passive voice overuse)
    """

    RULES = [
        # 1. Duplicate contiguous word ("the the", "is is")
        {
            "pattern": re.compile(r"\b([a-zA-Z]+)\s+\1\b", re.IGNORECASE),
            "ruleId": "EN_DUPLICATE_WORD",
            "message": "Repeated word: Contiguous duplicate word detected.",
            "repl_func": lambda m: m.group(1),
            "type": "typography",
            "severity": "error",
        },
        # 2. Subject-verb agreement: "He/She/It/The student do not" -> "does not"
        {
            "pattern": re.compile(r"\b(he|she|it|the\s+[a-z]*[^s\W])\s+do\s+not\b", re.IGNORECASE),
            "ruleId": "EN_SVA_DO_NOT",
            "message": "Subject-verb agreement: Third-person singular requires 'does not' rather than 'do not'.",
            "repl_func": lambda m: f"{m.group(1)} does not",
            "type": "agreement",
            "severity": "error",
        },
        # 3. Subject-verb agreement: "The group of [noun] are" -> "is"
        {
            "pattern": re.compile(r"\b(the\s+group\s+of\s+[a-z]+)\s+are\b", re.IGNORECASE),
            "ruleId": "EN_COLLECTIVE_NOUN_SVA",
            "message": "Collective noun agreement: Singular subject 'group' takes singular verb 'is'.",
            "repl_func": lambda m: f"{m.group(1)} is",
            "type": "agreement",
            "severity": "error",
        },
        # 4. Spacing before comma / period ("word , word" -> "word, word")
        {
            "pattern": re.compile(r"(\w+)\s+([,\.;:!\?])"),
            "ruleId": "EN_SPACE_BEFORE_PUNCTUATION",
            "message": "Typography: Unwanted space before punctuation mark.",
            "repl_func": lambda m: f"{m.group(1)}{m.group(2)}",
            "type": "typography",
            "severity": "warning",
        },
        # 5. Passive voice stylistic advice
        {
            "pattern": re.compile(r"\b(was|were)\s+([a-z]+ed)\s+by\s+the\s+researchers\b", re.IGNORECASE),
            "ruleId": "EN_PASSIVE_VOICE",
            "message": "Style: Consider active voice for clearer scholarly prose.",
            "repl_func": lambda m: f"the researchers {m.group(2)}",
            "type": "style",
            "severity": "info",
        },
    ]

    def check(self, text: str) -> List[Dict[str, Any]]:
        issues: List[Dict[str, Any]] = []

        for rule in self.RULES:
            pattern = rule["pattern"]
            for match in pattern.finditer(text):
                offset = match.start()
                length = match.end() - offset
                replacement = rule["repl_func"](match)

                issues.append({
                    "id": f"gr_en_{uuid.uuid4().hex[:8]}",
                    "message": rule["message"],
                    "shortMessage": rule["ruleId"].replace("_", " ").title(),
                    "offset": offset,
                    "length": length,
                    "type": rule["type"],
                    "severity": rule["severity"],
                    "ruleId": rule["ruleId"],
                    "replacements": [replacement],
                    "context": {
                        "text": text[max(0, offset - 15):min(len(text), offset + length + 15)],
                        "offset": offset,
                        "length": length,
                    },
                    "language": "en",
                })

        return issues
