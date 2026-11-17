import re
import uuid
from typing import List, Dict, Any, Set


class HindiSpellChecker:
    """
    Morphological and phonetic spell checker for academic and scholarly Hindi.
    Validates Devanagari tokens and generates candidate corrections for common
    orthographic errors (nuqta, vowel length, anusvara/chandrabindu).
    """

    # Curated dictionary of scholarly and standard Hindi vocabulary
    STANDARD_HINDI_VOCABULARY: Set[str] = {
        "प्रस्तावना", "निष्कर्ष", "सारांश", "अनुसंधान", "विश्वविद्यालय", "अध्याय",
        "पुस्तकालय", "लेखक", "प्रकाशक", "संस्करण", "शोध", "कार्यप्रणाली", "साहित्य",
        "समीक्षा", "परिणाम", "विश्लेषण", "परिकल्पना", "प्रमेय", "उपपत्ति", "सिद्धांत",
        "विज्ञान", "गणित", "भाषा", "विद्यार्थी", "शिक्षक", "संस्थान", "महाविद्यालय",
        "अध्ययन", "विकास", "समाज", "इतिहास", "राजनीति", "अर्थशास्त्र", "दर्शन",
        "पुस्तक", "ग्रंथ", "रचना", "कवि", "कविता", "कहानी", "उपन्यास", "नाटक",
        "भारत", "हिंदी", "संस्कृत", "अंग्रेजी", "ज्ञान", "सूचना", "प्रौद्योगिकी",
        "पर्यावरण", "प्रकृति", "संस्कृति", "परंपरा", "विचार", "दृष्टिकोण", "मूल्य",
        "लड़का", "लड़की", "लड़के", "लड़कियां", "किताब", "किताबें", "बात", "बातें",
        "पत्र", "देश", "राष्ट्रपिता", "चर्चा", "महात्मा", "गांधी", "गांधीजी",
        "है", "हैं", "था", "थे", "थी", "थीं", "होता", "होती", "होते", "होगा", "होगी", "होंगे",
        "जाता", "जाती", "जाते", "रहा", "रही", "रहे", "सकता", "सकती", "सकते",
        "किया", "किए", "की", "दिया", "दिए", "दी", "लिया", "लिए", "ली",
        "और", "तथा", "एवं", "लेकिन", "किंतु", "परंतु", "क्योंकि", "इसलिए", "यदि", "तो",
        "यह", "वह", "ये", "वे", "मैं", "हम", "तुम", "आप", "उसका", "उसकी", "उसके",
        "इनका", "इनकी", "इनके", "अपना", "अपनी", "अपने", "ने", "को", "से", "में", "पर", "का", "के", "की",
    }

    # Common typographical errors mapped to corrections
    COMMON_TYPOS: Dict[str, str] = {
        "प्रस्तावनाा": "प्रस्तावना",
        "विश्लषण": "विश्लेषण",
        "अध्यायन": "अध्ययन",
        "साहित्‍य": "साहित्य",
        "विद्यार्ति": "विद्यार्थी",
        "पर्यावरन": "पर्यावरण",
        "इतीहास": "इतिहास",
        "समीक्शा": "समीक्षा",
        "परिकल्पणा": "परिकल्पना",
        "विसलेषण": "विश्लेषण",
        "किय": "किए",
        "लिये": "लिए",
    }

    DEVANAGARI_WORD_RE = re.compile(r"[\u0900-\u097F]+")

    def check(self, text: str, ignored_words: List[str] = None) -> List[Dict[str, Any]]:
        ignored_set = set(ignored_words or [])
        issues: List[Dict[str, Any]] = []

        for match in self.DEVANAGARI_WORD_RE.finditer(text):
            word = match.group(0)
            offset = match.start()
            length = len(word)

            if word in ignored_set or word in self.STANDARD_HINDI_VOCABULARY:
                continue

            # Check direct known typos
            if word in self.COMMON_TYPOS:
                replacement = self.COMMON_TYPOS[word]
                issues.append({
                    "id": f"sp_hi_{uuid.uuid4().hex[:8]}",
                    "message": f"वर्तनी त्रुटि (Spelling error): '{word}' अशुद्ध वर्तनी है।",
                    "shortMessage": "वर्तनी अशुद्धि",
                    "offset": offset,
                    "length": length,
                    "type": "spelling",
                    "severity": "error",
                    "ruleId": "HINDI_SPELL_ERROR",
                    "replacements": [replacement],
                    "context": {
                        "text": text[max(0, offset - 15):min(len(text), offset + length + 15)],
                        "offset": offset,
                        "length": length,
                    },
                    "language": "hi",
                })
            elif len(word) > 3 and not self._is_likely_inflection(word):
                candidates = self._find_candidates(word)
                if candidates:
                    issues.append({
                        "id": f"sp_hi_{uuid.uuid4().hex[:8]}",
                        # QC: the built-in list is small (no Hunspell yet), so an unknown word is
                        # only a hint, never an error.
                        "message": f"'{word}' WAIMS शब्दकोश में नहीं है। क्या आपका आशय इनमें से कोई है?",
                        "shortMessage": "शब्दकोश में नहीं",
                        "offset": offset,
                        "length": length,
                        "type": "spelling",
                        "severity": "info",
                        "ruleId": "HINDI_UNKNOWN_WORD",
                        "replacements": candidates[:3],
                        "context": {
                            "text": text[max(0, offset - 15):min(len(text), offset + length + 15)],
                            "offset": offset,
                            "length": length,
                        },
                        "language": "hi",
                    })

        return issues

    def _is_likely_inflection(self, word: str) -> bool:
        # Check if derived by standard plural/oblique suffixes: ों (on), ें (en), याँ (yan)
        suffixes = ["ों", "एं", "ें", "ियां", "ियों", "पूर्वक", "ता", "करण"]
        for suf in suffixes:
            if word.endswith(suf):
                base = word[:-len(suf)]
                if base in self.STANDARD_HINDI_VOCABULARY:
                    return True
        return False

    def _find_candidates(self, word: str) -> List[str]:
        candidates = []
        for known in self.STANDARD_HINDI_VOCABULARY:
            if abs(len(known) - len(word)) <= 2:
                dist = self._levenshtein(word, known)
                if dist <= (1 if len(word) <= 5 else 2):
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
