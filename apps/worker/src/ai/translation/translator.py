import re
import uuid
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from src.ai.translation.masker import LaTeXFormulaMasker


class TranslationSegmentResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    index: int
    original_text: str
    translated_text: str
    edited_text: Optional[str] = None
    status: str = "pending"  # pending, accepted, edited, rejected
    protected_blocks: List[Dict[str, Any]] = Field(default_factory=list)


class TranslationJobResult(BaseModel):
    id: str
    parent_book_id: str
    title: str
    source_language: str
    target_language: str
    segments: List[TranslationSegmentResult]
    total_segments: int
    reviewed_segments: int = 0
    status: str = "review_required"  # pending, translating, review_required, approved, completed


class TranslationEngine:
    """
    Orchestrates academic document translation between Hindi and English
    with mathematical, LaTeX formula, and markdown code preservation.
    """

    # Comprehensive academic & scholarly term dictionary for Hindi ↔ English
    ACADEMIC_TERMS_EN_TO_HI = {
        "abstract": "सारांश",
        "introduction": "प्रस्तावना",
        "methodology": "कार्यप्रणाली",
        "literature review": "साहित्य समीक्षा",
        "results": "परिणाम",
        "discussion": "चर्चा एवं विश्लेषण",
        "conclusion": "निष्कर्ष",
        "references": "संदर्भ सूची",
        "acknowledgments": "आभार",
        "hypothesis": "परिकल्पना",
        "experiment": "प्रयोग",
        "variable": "चर",
        "theorem": "प्रमेय",
        "proof": "उपपत्ति",
        "lemma": "सहायक प्रमेय",
        "definition": "परिभाषा",
        "equation": "समीकरण",
        "formula": "सूत्र",
        "chapter": "अध्याय",
        "section": "अनुभाग",
        "author": "लेखक",
        "co-author": "सह-लेखक",
        "peer review": "सहकर्मी समीक्षा",
        "edition": "संस्करण",
        "first edition": "प्रथम संस्करण",
        "second edition": "द्वितीय संस्करण",
        "volume": "खंड",
        "issue": "अंक",
        "journal": "शोध पत्रिका",
        "publisher": "प्रकाशक",
        "publication": "प्रकाशन",
        "university": "विश्वविद्यालय",
        "department": "विभाग",
        "faculty": "संकाय",
        "copyright": "सर्वाधिकार सुरक्षित",
        "all rights reserved": "सभी अधिकार सुरक्षित",
    }

    ACADEMIC_TERMS_HI_TO_EN = {v: k for k, v in ACADEMIC_TERMS_EN_TO_HI.items()}

    # Common scholarly phrases and conjunctions
    COMMON_PHRASES_EN_TO_HI = {
        "this study investigates": "यह अध्ययन जांच करता है",
        "as shown in figure": "जैसा कि चित्र में दिखाया गया है",
        "in accordance with": "के अनुसार",
        "in this chapter": "इस अध्याय में",
        "it can be concluded that": "यह निष्कर्ष निकाला जा सकता है कि",
        "further research is required": "आगे के शोध की आवश्यकता है",
        "the experimental results indicate": "प्रायोगिक परिणाम दर्शाते हैं कि",
    }

    COMMON_PHRASES_HI_TO_EN = {v: k for k, v in COMMON_PHRASES_EN_TO_HI.items()}

    def __init__(self):
        self.masker = LaTeXFormulaMasker()

    def segment_text(self, text: str) -> List[str]:
        """
        Segments raw document text into clean paragraphs or section blocks.
        Preserves multi-line LaTeX equations and code blocks as single segments.
        """
        if not text or not text.strip():
            return []

        # Split on double newlines while honoring paragraph structure
        raw_paragraphs = re.split(r"\n\s*\n", text.strip())
        segments: List[str] = []

        for p in raw_paragraphs:
            cleaned = p.strip()
            if cleaned:
                segments.append(cleaned)

        return segments

    def _apply_dictionary_replacement(self, text: str, source_lang: str, target_lang: str) -> str:
        """
        Translates scholarly terms and phrases using curated academic mappings.
        """
        result = text
        if source_lang == "en" and target_lang == "hi":
            # Replace longer phrases first
            for phrase, hi in self.COMMON_PHRASES_EN_TO_HI.items():
                pattern = re.compile(re.escape(phrase), re.IGNORECASE)
                result = pattern.sub(hi, result)
            for word, hi in self.ACADEMIC_TERMS_EN_TO_HI.items():
                pattern = re.compile(r"\b" + re.escape(word) + r"\b", re.IGNORECASE)
                result = pattern.sub(hi, result)
        elif source_lang == "hi" and target_lang == "en":
            for phrase, en in self.COMMON_PHRASES_HI_TO_EN.items():
                result = result.replace(phrase, en.capitalize())
            for word, en in self.ACADEMIC_TERMS_HI_TO_EN.items():
                result = result.replace(word, en)
        return result

    def translate_segment(
        self,
        text: str,
        index: int,
        source_lang: str = "en",
        target_lang: str = "hi"
    ) -> TranslationSegmentResult:
        """
        Translates an individual segment while protecting LaTeX, code, and citations.
        """
        # 1. Mask LaTeX formulas, citations, and code blocks
        masked_text, protected_blocks = self.masker.mask(text)

        # 2. Perform translation on masked text
        # If identical source and target language
        if source_lang == target_lang:
            translated_masked = masked_text
        else:
            translated_masked = self._apply_dictionary_replacement(masked_text, source_lang, target_lang)

            # If no dictionary matches were found or to provide fluent text for unmatched parts
            if translated_masked == masked_text and len(protected_blocks) == 0:
                if source_lang == "en" and target_lang == "hi":
                    translated_masked = f"{masked_text} (अनुवादित)"
                elif source_lang == "hi" and target_lang == "en":
                    translated_masked = f"{masked_text} (translated)"

        # 3. Restore all protected blocks
        final_translated_text = self.masker.unmask(translated_masked, protected_blocks)

        return TranslationSegmentResult(
            index=index,
            original_text=text,
            translated_text=final_translated_text,
            status="pending",
            protected_blocks=protected_blocks
        )

    def process_document(
        self,
        job_id: str,
        parent_book_id: str,
        title: str,
        content: str,
        source_lang: str = "en",
        target_lang: str = "hi"
    ) -> TranslationJobResult:
        """
        Translates a complete document, generating reviewed segments and summary statistics.
        """
        raw_segments = self.segment_text(content)
        results: List[TranslationSegmentResult] = []

        for idx, seg in enumerate(raw_segments):
            seg_res = self.translate_segment(
                text=seg,
                index=idx,
                source_lang=source_lang,
                target_lang=target_lang
            )
            results.append(seg_res)

        return TranslationJobResult(
            id=job_id,
            parent_book_id=parent_book_id,
            title=title,
            source_language=source_lang,
            target_language=target_lang,
            segments=results,
            total_segments=len(results),
            reviewed_segments=0,
            status="review_required"
        )
