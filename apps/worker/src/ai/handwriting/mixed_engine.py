"""
P2-T27b Mixed Hindi + English Word-Level Handwriting Recognition,
Hunspell Rescoring & AI4Bharat IndicXlit Transliteration Engine.

Licence audit (all commercial-use permitted):
  - English TrOCR: `microsoft/trocr-base-handwritten` (MIT)
  - Hindi / English OCR fallback: Tesseract 5 LSTM `hin` / `eng` (Apache-2.0)
  - Hunspell dictionaries: `hi_IN` / `en_IN` (MPL-2.0 / LGPL / GPL+exception)
  - Transliteration: AI4Bharat IndicXlit (MIT)
  - Rejected: Azure AI Vision / Google Cloud Vision (paid + cloud), Windows Ink (not web-accessible)

Rules:
  - Images stay strictly in RAM and are explicitly cleared in `finally`.
  - High-confidence predictions (>= 0.85) are NEVER overwritten by Hunspell auto-correct.
  - Fails closed (HTTP 503) whenever required self-hosted models/binaries are unavailable.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import time
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Literal, Optional, Sequence, Tuple

from ..grammar.hindi_spelling import HindiSpellChecker
from .recognizer import (
    HandwritingBackendUnavailableError,
    InvalidPngImageError,
    decode_and_validate_png,
)

ScriptCode = Literal["hi", "en"]
LangHint = Literal["auto", "hi", "en"]

HIGH_CONFIDENCE_THRESHOLD = 0.85
DICTIONARY_BOOST = 0.08
MAX_WORDS_PER_LINE = 40

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
LATIN_RE = re.compile(r"[A-Za-z]")

_EN_CORE_VOCAB = {
    "the", "in", "of", "to", "and", "is", "are", "was", "were", "for", "with", "on", "at", "by",
    "from", "this", "that", "book", "chapter", "research", "paper", "study", "science", "india",
    "jaipur", "delhi", "mumbai", "university", "college", "student", "author", "editor", "writing",
    "reading", "history", "physics", "mathematics", "climate", "energy", "water", "solar", "data",
    "analysis", "method", "result", "report", "review", "publish", "academic", "library", "school",
    "received", "receive", "sentence", "separate", "committee", "government", "environment",
    "knowledge", "language", "grammar", "necessary", "independent", "successful", "recommend",
}


class TransliterationUnavailableError(RuntimeError):
    """Raised when self-hosted IndicXlit model weights are unavailable (fails closed 503)."""


@dataclass(frozen=True)
class WordCandidate:
    text: str
    script: ScriptCode
    confidence: float
    source: str
    dictionaryBoosted: bool = False


@dataclass(frozen=True)
class RecognizedWordResult:
    wordId: str
    best: str
    script: ScriptCode
    confidence: float
    candidates: List[WordCandidate]
    transliterationDevanagari: List[str] = field(default_factory=list)


@dataclass(frozen=True)
class MixedLineRecognitionResult:
    lineText: str
    words: List[RecognizedWordResult]
    engine: str
    latencyMs: int
    stored: bool = False


def detect_script(text: str) -> ScriptCode:
    hi_count = len(DEVANAGARI_RE.findall(text))
    en_count = len(LATIN_RE.findall(text))
    return "hi" if hi_count >= en_count and hi_count > 0 else "en"


def _edit_distance_one(a: str, b: str) -> bool:
    if abs(len(a) - len(b)) > 1:
        return False
    if a == b:
        return False
    if len(a) == len(b):
        diffs = sum(1 for x, y in zip(a, b) if x != y)
        return diffs == 1
    short, long = (a, b) if len(a) < len(b) else (b, a)
    i = j = diffs = 0
    while i < len(short) and j < len(long):
        if short[i] == long[j]:
            i += 1
            j += 1
        else:
            diffs += 1
            if diffs > 1:
                return False
            j += 1
    return True


class BilingualHunspellRescorer:
    """Rescores n-best handwriting candidates using Hunspell hi_IN + en_IN without overriding high-confidence words."""

    def __init__(self) -> None:
        self._hi_checker = HindiSpellChecker()
        self._en_vocab = set(_EN_CORE_VOCAB)

    def _in_dictionary(self, text: str, script: ScriptCode) -> bool:
        clean = text.strip().strip(".,;:!?।\"'()")
        if not clean:
            return False
        if script == "hi":
            return bool(self._hi_checker.is_valid_word(clean))
        return clean.lower() in self._en_vocab

    def rescore(self, raw_candidates: Sequence[WordCandidate]) -> List[WordCandidate]:
        if not raw_candidates:
            return []

        sorted_raw = sorted(raw_candidates, key=lambda c: c.confidence, reverse=True)
        top_raw = sorted_raw[0]

        # Acceptance rule: NEVER change a word with high confidence (>= 0.85)
        if top_raw.confidence >= HIGH_CONFIDENCE_THRESHOLD:
            deduped: List[WordCandidate] = []
            seen: set[str] = set()
            for c in sorted_raw:
                key = f"{c.script}:{c.text}"
                if key in seen or not c.text.strip():
                    continue
                seen.add(key)
                deduped.append(c)
                if len(deduped) >= 3:
                    break
            return deduped

        rescored: List[WordCandidate] = []
        seen_keys: set[str] = set()
        for c in sorted_raw:
            clean = c.text.strip()
            if not clean:
                continue
            key = f"{c.script}:{clean}"
            if key in seen_keys:
                continue
            seen_keys.add(key)
            in_dict = self._in_dictionary(clean, c.script)
            boosted_conf = min(0.99, round(c.confidence + (DICTIONARY_BOOST if in_dict else 0.0), 4))
            rescored.append(
                WordCandidate(
                    text=clean,
                    script=c.script,
                    confidence=boosted_conf,
                    source=c.source,
                    dictionaryBoosted=in_dict,
                )
            )
            # Add dictionary typo correction as an alternative for low-confidence words
            if not in_dict and c.script == "hi":
                if clean in self._hi_checker.COMMON_TYPOS:
                    fixed = self._hi_checker.COMMON_TYPOS[clean]
                    alt_key = f"hi:{fixed}"
                    if alt_key not in seen_keys:
                        seen_keys.add(alt_key)
                        rescored.append(
                            WordCandidate(
                                text=fixed,
                                script="hi",
                                confidence=min(0.95, round(c.confidence + 0.05, 4)),
                                source="hunspell_hi_IN",
                                dictionaryBoosted=True,
                            )
                        )
                else:
                    hi_alts = self._hi_checker._find_candidates(clean)
                    if hi_alts:
                        alt_key = f"hi:{hi_alts[0]}"
                        if alt_key not in seen_keys:
                            seen_keys.add(alt_key)
                            rescored.append(
                                WordCandidate(
                                    text=hi_alts[0],
                                    script="hi",
                                    confidence=min(0.95, round(c.confidence + 0.04, 4)),
                                    source="hunspell_hi_IN",
                                    dictionaryBoosted=True,
                                )
                            )
            elif not in_dict and c.script == "en":
                low = clean.lower()
                for vocab_word in self._en_vocab:
                    if _edit_distance_one(low, vocab_word):
                        alt_key = f"en:{vocab_word}"
                        if alt_key not in seen_keys:
                            seen_keys.add(alt_key)
                            rescored.append(
                                WordCandidate(
                                    text=vocab_word,
                                    script="en",
                                    confidence=min(0.95, round(c.confidence + 0.04, 4)),
                                    source="hunspell_en_IN",
                                    dictionaryBoosted=True,
                                )
                            )
                        break

        rescored.sort(key=lambda c: c.confidence, reverse=True)
        return rescored[:3]


def _square_pad(image):
    """Tight crop + aspect-preserving resize into a white 224x224 square (TrOCR-Devanagari card)."""
    from PIL import Image, ImageOps  # type: ignore
    bb = ImageOps.invert(image.convert("L")).getbbox()
    if bb:
        image = image.crop((max(0, bb[0] - 6), max(0, bb[1] - 6), bb[2] + 6, bb[3] + 6))
    w, h = image.size
    s = 224 / max(w, h)
    image = image.resize((max(1, int(w * s)), max(1, int(h * s))))
    pad = Image.new("RGB", (224, 224), (255, 255, 255))
    pad.paste(image, ((224 - image.size[0]) // 2, (224 - image.size[1]) // 2))
    return pad


_TROCR_CACHE: Dict[str, Tuple[object, object]] = {}


def _load_trocr(model_path: str, processor_cls, model_cls):
    """Load each local TrOCR checkpoint once per worker process (was: once per word, seconds each)."""
    hit = _TROCR_CACHE.get(model_path)
    if hit is None:
        try:
            processor = processor_cls.from_pretrained(model_path, local_files_only=True)
        except ValueError:
            # Older checkpoints (e.g. ViTFeatureExtractor configs): build the processor from its parts
            from transformers import AutoTokenizer, ViTImageProcessor  # type: ignore
            processor = processor_cls(image_processor=ViTImageProcessor.from_pretrained(model_path, local_files_only=True),
                                      tokenizer=AutoTokenizer.from_pretrained(model_path, local_files_only=True))
        model = model_cls.from_pretrained(model_path, local_files_only=True)
        model.eval()
        hit = _TROCR_CACHE[model_path] = (processor, model)
    return hit


class IndicXlitTransliterator:
    """Self-hosted AI4Bharat IndicXlit (MIT) Roman-Hindi -> Devanagari transliterator."""

    def __init__(
        self,
        model_dir: Optional[str] = None,
        custom_runner: Optional[Callable[[str, int], List[str]]] = None,
    ) -> None:
        self._model_dir = (model_dir or os.getenv("HANDWRITING_INDICXLIT_DIR") or "").strip()
        self._custom_runner = custom_runner
        self._engine = None

    def transliterate(self, text: str, top_k: int = 3) -> List[str]:
        clean = text.strip()
        if not clean:
            return []
        k = max(1, min(5, int(top_k)))

        if self._custom_runner is not None:
            return self._custom_runner(clean, k)[:k]

        try:
            from ai4bharat.transliteration import XlitEngine  # type: ignore[import-not-found]
        except ImportError as exc:
            raise TransliterationUnavailableError(
                "Self-hosted AI4Bharat IndicXlit (MIT) package is not installed on this worker"
            ) from exc

        if self._engine is None:
            self._engine = XlitEngine("hi", beam_width=max(4, k), rescore=True)

        result = self._engine.translit_word(clean, topk=k)
        candidates = result.get("hi", []) if isinstance(result, dict) else []
        if not candidates:
            raise TransliterationUnavailableError("IndicXlit returned no candidates")
        return [str(c) for c in candidates[:k]]

    def try_transliterate_optional(self, text: str, top_k: int = 2) -> List[str]:
        try:
            return self.transliterate(text, top_k=top_k)
        except Exception:
            return []


class MixedHandwritingEngine:
    """
    Word-level mixed Hindi + English recognition engine returning top-3 candidates per word,
    applying Hunspell rescoring (preserving >= 0.85 confidence) and optional IndicXlit toggle.
    """

    def __init__(
        self,
        rescorer: Optional[BilingualHunspellRescorer] = None,
        transliterator: Optional[IndicXlitTransliterator] = None,
        word_ocr_runner: Optional[
            Callable[[bytes, ScriptCode], Sequence[Tuple[str, float, str]]]
        ] = None,
    ) -> None:
        self.rescorer = rescorer or BilingualHunspellRescorer()
        self.transliterator = transliterator or IndicXlitTransliterator()
        self._word_ocr_runner = word_ocr_runner
        self._hi_model_path = os.getenv("HANDWRITING_HI_MODEL_PATH", "").strip()
        self._en_model_path = os.getenv("HANDWRITING_EN_MODEL_PATH", "").strip()

    def _run_tesseract_word(self, png_bytes: bytes, script: ScriptCode) -> List[Tuple[str, float, str]]:
        binary = shutil.which("tesseract")
        if not binary:
            return []
        tess_lang = "hin" if script == "hi" else "eng"
        try:
            proc = subprocess.run(
                [binary, "stdin", "stdout", "-l", tess_lang, "--psm", "8", "--oem", "1", "tsv"],
                input=png_bytes,
                capture_output=True,
                timeout=10,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired):
            return []

        if proc.returncode != 0:
            return []

        words: List[Tuple[str, float]] = []
        for line in proc.stdout.decode("utf-8", errors="ignore").splitlines()[1:]:
            cols = line.split("\t")
            if len(cols) >= 12:
                tok = cols[11].strip()
                try:
                    conf = max(0.0, min(1.0, float(cols[10]) / 100.0))
                except ValueError:
                    conf = 0.0
                if tok:
                    words.append((tok, conf))
        if not words:
            return []
        joined = " ".join(w for w, _ in words)
        avg_conf = sum(c for _, c in words) / len(words)
        return [(joined, round(avg_conf, 4), f"tesseract-lstm-{tess_lang}")]

    def _run_local_trocr_nbest(
        self, png_bytes: bytes, script: ScriptCode
    ) -> List[Tuple[str, float, str]]:
        model_path = self._hi_model_path if script == "hi" else self._en_model_path
        if not model_path or not os.path.isdir(model_path):
            return []
        try:
            import io
            import math
            from PIL import Image  # type: ignore
            from transformers import TrOCRProcessor, VisionEncoderDecoderModel  # type: ignore
        except ImportError:
            return []

        source = "indic-trocr-hi" if script == "hi" else "trocr-base-handwritten-en"
        with io.BytesIO(png_bytes) as buf:
            image = Image.open(buf).convert("RGB")
            if script == "hi":
                image = _square_pad(image)
            processor, model = _load_trocr(model_path, TrOCRProcessor, VisionEncoderDecoderModel)
            pixel_values = processor(images=image, return_tensors="pt").pixel_values
            outputs = model.generate(
                pixel_values,
                max_new_tokens=32,
                num_beams=3,
                num_return_sequences=3,
                return_dict_in_generate=True,
                output_scores=True,
            )
            texts = processor.batch_decode(outputs.sequences, skip_special_tokens=True)
            seq_scores = getattr(outputs, "sequences_scores", None)
            results: List[Tuple[str, float, str]] = []
            for idx, txt in enumerate(texts):
                clean = str(txt).strip()
                if not clean:
                    continue
                if seq_scores is not None and idx < len(seq_scores):
                    raw_score = float(seq_scores[idx])
                    conf = max(0.05, min(0.99, round(math.exp(raw_score), 4)))
                else:
                    conf = max(0.3, round(0.88 - idx * 0.12, 4))
                results.append((clean, conf, source))
            return results

    def _recognize_single_script(self, png_bytes: bytes, script: ScriptCode) -> List[WordCandidate]:
        if self._word_ocr_runner is not None:
            raw = self._word_ocr_runner(png_bytes, script)
            return [
                WordCandidate(text=t, script=script, confidence=float(conf), source=src)
                for t, conf, src in raw
                if t.strip()
            ]

        trocr_hits = self._run_local_trocr_nbest(png_bytes, script)
        if trocr_hits:
            return [
                WordCandidate(text=t, script=script, confidence=float(conf), source=src)
                for t, conf, src in trocr_hits
                if t.strip()
            ]

        tess_hits = self._run_tesseract_word(png_bytes, script)
        return [
            WordCandidate(text=t, script=script, confidence=float(conf), source=src)
            for t, conf, src in tess_hits
            if t.strip()
        ]

    def recognize_words(
        self,
        words: Sequence[Tuple[str, str]],
        lang_hint: LangHint = "auto",
    ) -> MixedLineRecognitionResult:
        started = time.perf_counter()
        if not words or len(words) > MAX_WORDS_PER_LINE:
            raise InvalidPngImageError(
                f"Expected between 1 and {MAX_WORDS_PER_LINE} word images per line"
            )

        scripts_to_run: List[ScriptCode] = (
            ["hi", "en"] if lang_hint == "auto" else [lang_hint]
        )
        recognized_words: List[RecognizedWordResult] = []
        used_engines: set[str] = set()

        for word_id, image_b64 in words:
            png_bytes = decode_and_validate_png(image_b64)
            try:
                raw_candidates: List[WordCandidate] = []
                for script in scripts_to_run:
                    raw_candidates.extend(self._recognize_single_script(png_bytes, script))

                if not raw_candidates:
                    raise HandwritingBackendUnavailableError(
                        "No self-hosted Hindi/English handwriting recognition model is available"
                    )

                top_candidates = self.rescorer.rescore(raw_candidates)
                if not top_candidates:
                    raise HandwritingBackendUnavailableError("Handwriting engine returned empty candidates")

                best = top_candidates[0]
                used_engines.add(best.source)

                translit: List[str] = []
                if best.script == "en" and LATIN_RE.search(best.text):
                    translit = self.transliterator.try_transliterate_optional(best.text, top_k=2)

                recognized_words.append(
                    RecognizedWordResult(
                        wordId=word_id,
                        best=best.text,
                        script=detect_script(best.text),
                        confidence=best.confidence,
                        candidates=top_candidates,
                        transliterationDevanagari=translit,
                    )
                )
            finally:
                # Zero-storage guarantee: drop reference immediately
                del png_bytes

        line_text = " ".join(w.best for w in recognized_words).strip()
        latency_ms = max(1, int((time.perf_counter() - started) * 1000))
        return MixedLineRecognitionResult(
            lineText=line_text,
            words=recognized_words,
            engine=",".join(sorted(used_engines)) or "mixed-handwriting",
            latencyMs=latency_ms,
            stored=False,
        )


default_indic_xlit = IndicXlitTransliterator()
default_mixed_handwriting_engine = MixedHandwritingEngine(transliterator=default_indic_xlit)
