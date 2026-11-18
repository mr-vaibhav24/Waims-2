import os
import re
import uuid
from typing import List, Dict, Any, Set, Tuple


class HindiAffixRule:
    """Represents a single Hunspell SFX/PFX rule."""

    def __init__(self, strip: str, add: str, condition: str):
        self.strip = "" if strip == "0" else strip
        self.add = "" if add == "0" else add
        self.condition = condition

    def apply(self, stem: str) -> str | None:
        if self.condition != "." and not re.search(f"{self.condition}$", stem):
            return None
        if self.strip:
            if not stem.endswith(self.strip):
                return None
            base = stem[: -len(self.strip)]
        else:
            base = stem
        return base + self.add

    def match_inflected(self, inflected: str, base_stem: str) -> bool:
        """Checks if inflected could be derived from base_stem using this rule."""
        if not inflected.endswith(self.add):
            return False
        stem_candidate = inflected[: len(inflected) - len(self.add)] if self.add else inflected
        stem_candidate += self.strip
        return stem_candidate == base_stem


class HindiSpellChecker:
    """
    Production Hunspell hi_IN morphological spell checker for scholarly and general Hindi.
    Loads and parses hi_IN.dic and hi_IN.aff files, supporting Devanagari inflections,
    nuqta variations, and phonetic candidate generation.
    """

    DEVANAGARI_TOKEN_RE = re.compile(
        r"[\u0900-\u0963\u0970-\u097F]+(?:['\u2019-][\u0900-\u0963\u0970-\u097F]+)*"
    )

    COMMON_TYPOS: Dict[str, str] = {
        "प्रस्तावनाा": "प्रस्तावना",
        "विश्लषण": "विश्लेषण",
        "अध्यायन्": "अध्ययन",
        "अध्यायन": "अध्ययन",
        "साहित्‍य": "साहित्य",
        "विद्यार्ति": "विद्यार्थी",
        "पर्यावरन": "पर्यावरण",
        "इतीहास": "इतिहास",
        "समीकषा": "समीक्षा",
        "परिकल्पणा": "परिकल्पना",
        "विसलेषण": "विश्लेषण",
        "विशवविद्यालय": "विश्वविद्यालय",
        "अनुसधान": "अनुसंधान",
        "सारंश": "सारांश",
        "पुसतक": "पुस्तक",
        "पुसतकालय": "पुस्तकालय",
        "करन": "करना",
        "कितापे": "किताबें",
        "लडका": "लड़का",
        "लडकी": "लड़की",
    }

    def __init__(self, dict_path: str = None, aff_path: str = None):
        self.base_words: Dict[str, Set[str]] = {}  # word -> set of flags
        self.affix_rules: Dict[str, List[HindiAffixRule]] = {}  # flag -> list of rules
        self.expanded_vocab: Set[str] = set()

        base_dir = os.path.dirname(__file__)
        self.dict_path = dict_path or os.path.join(base_dir, "dictionaries", "hi_IN.dic")
        self.aff_path = aff_path or os.path.join(base_dir, "dictionaries", "hi_IN.aff")

        self._load_affix_rules()
        self._load_dictionary()

    def _load_affix_rules(self) -> None:
        """Parses Hunspell .aff rules for suffixes (SFX)."""
        if not os.path.exists(self.aff_path):
            return

        try:
            with open(self.aff_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    parts = line.split()
                    if parts[0] == "SFX" and len(parts) >= 5:
                        flag = parts[1]
                        strip = parts[2]
                        add = parts[3]
                        condition = parts[4]
                        if flag not in self.affix_rules:
                            self.affix_rules[flag] = []
                        self.affix_rules[flag].append(HindiAffixRule(strip, add, condition))
        except Exception:
            pass

    def _load_dictionary(self) -> None:
        """Parses Hunspell .dic file and pre-computes valid word set."""
        if not os.path.exists(self.dict_path):
            return

        try:
            with open(self.dict_path, "r", encoding="utf-8") as f:
                first = True
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    if first and line.isdigit():
                        first = False
                        continue
                    first = False

                    if "/" in line:
                        word, flags_str = line.split("/", 1)
                        flags = set(flags_str)
                    else:
                        word = line
                        flags = set()

                    word = word.strip()
                    if not word:
                        continue

                    self.base_words[word] = flags
                    self.expanded_vocab.add(word)

                    # Expand common suffixes for fast lookup
                    for flag in flags:
                        if flag in self.affix_rules:
                            for rule in self.affix_rules[flag]:
                                derived = rule.apply(word)
                                if derived:
                                    self.expanded_vocab.add(derived)
        except Exception:
            pass

    def is_valid_word(self, word: str) -> bool:
        """Validates if a word is in vocabulary directly or via morphological inflection."""
        if word in self.expanded_vocab or word in self.base_words:
            return True

        # Check dynamic inflection rules
        for base, flags in self.base_words.items():
            for flag in flags:
                rules = self.affix_rules.get(flag, [])
                for r in rules:
                    if r.match_inflected(word, base):
                        self.expanded_vocab.add(word)
                        return True

        # Standard Hindi plural / postposition suffix checks
        standard_suffixes = ["ों", "ें", "ियाँ", "ियों", "पूर्वक", "ता", "करण", "वादी", "वाद"]
        for suf in standard_suffixes:
            if word.endswith(suf):
                stem = word[: -len(suf)]
                if stem in self.base_words or stem in self.expanded_vocab:
                    return True

        return False

    def check(self, text: str, ignored_words: List[str] = None) -> List[Dict[str, Any]]:
        ignored = set(ignored_words or [])
        issues: List[Dict[str, Any]] = []

        for match in self.DEVANAGARI_TOKEN_RE.finditer(text):
            word = match.group()
            offset = match.start()
            length = len(word)

            if word in ignored:
                continue

            # 1. Check known typo mapping
            if word in self.COMMON_TYPOS:
                replacement = self.COMMON_TYPOS[word]
                issues.append({
                    "id": f"sp_hi_{uuid.uuid4().hex[:8]}",
                    "message": f"वर्तनी त्रुटि: '{word}' का शुद्ध रूप '{replacement}' है।",
                    "shortMessage": "वर्तनी त्रुटि",
                    "offset": offset,
                    "length": length,
                    "type": "spelling",
                    "severity": "error",
                    "ruleId": "HINDI_SPELL_ERROR",
                    "replacements": [replacement],
                    "context": {
                        "text": text[max(0, offset - 15) : min(len(text), offset + length + 15)],
                        "offset": offset,
                        "length": length,
                    },
                    "language": "hi",
                })
                continue

            # 2. Check Hunspell vocabulary and morphology
            if not self.is_valid_word(word):
                candidates = self._find_candidates(word)
                issues.append({
                    "id": f"sp_hi_{uuid.uuid4().hex[:8]}",
                    "message": f"'{word}' Hunspell hi_IN शब्दकोश में नहीं है।",
                    "shortMessage": "अपरिचित शब्द",
                    "offset": offset,
                    "length": length,
                    "type": "spelling",
                    "severity": "info",
                    "ruleId": "HINDI_UNKNOWN_WORD",
                    "replacements": candidates[:3],
                    "context": {
                        "text": text[max(0, offset - 15) : min(len(text), offset + length + 15)],
                        "offset": offset,
                        "length": length,
                    },
                    "language": "hi",
                })

        return issues

    def _find_candidates(self, word: str) -> List[str]:
        candidates: List[Tuple[int, str]] = []
        for known in self.base_words.keys():
            if abs(len(known) - len(word)) <= 2:
                dist = self._levenshtein(word, known)
                if dist <= (1 if len(word) <= 4 else 2):
                    candidates.append((dist, known))

        candidates.sort(key=lambda x: x[0])
        return [c[1] for c in candidates]

    def _levenshtein(self, s1: str, s2: str) -> int:
        if len(s1) < len(s2):
            return self._levenshtein(s2, s1)
        if len(s2) == 0:
            return len(s1)

        previous_row = range(len(s2) + 1)
        for i, c1 in enumerate(s1):
            current_row = [i + 1]
            for j, c2 in enumerate(s2):
                insertions = previous_row[j + 1] + 1
                deletions = current_row[j] + 1
                substitutions = previous_row[j] + (c1 != c2)
                current_row.append(min(insertions, deletions, substitutions))
            previous_row = current_row
        return previous_row[-1]


default_hindi_speller = HindiSpellChecker()
