"""
Self-hosted open-source Hindi (Devanagari) & English handwriting recognition engine (Queue v6 #10).

Rules:
- Open-source self-hosted models only (no paid/cloud OCR APIs).
- Zero image persistence: PNG bytes stay strictly in RAM and are released immediately.
- Fail closed (HandwritingBackendUnavailableError -> HTTP 503) if no local open-source model
  is installed/available; never fabricate transcription output.
"""

from __future__ import annotations

import base64
import os
import shutil
import subprocess
import time
from dataclasses import dataclass
from typing import Literal, Optional

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
MAX_PNG_BYTES = 2 * 1024 * 1024  # 2 MB

SupportedLang = Literal["en", "hi"]


class InvalidPngImageError(ValueError):
    """Raised when input is not a valid PNG or exceeds size limits."""


class HandwritingBackendUnavailableError(RuntimeError):
    """Raised when no self-hosted open-source handwriting model is available (fails closed 503)."""


@dataclass(frozen=True)
class HandwritingRecognitionResult:
    text: str
    lang: SupportedLang
    engine: str
    latency_ms: int
    stored: bool = False


def decode_and_validate_png(image_base64: str) -> bytes:
    """Decodes base64 (with optional PNG data URL prefix) and validates PNG magic bytes & size."""
    raw = image_base64.strip()
    if raw.startswith("data:image/png;base64,"):
        raw = raw[len("data:image/png;base64,") :]
    elif raw.startswith("data:"):
        raise InvalidPngImageError("Only PNG images are accepted")

    # Quick upper-bound check before allocating full decoded buffer
    if len(raw) > int(MAX_PNG_BYTES * 1.4) + 64:
        raise InvalidPngImageError("Image exceeds 2 MB maximum size")

    try:
        decoded = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise InvalidPngImageError("Invalid base64 PNG payload") from exc

    if not decoded or len(decoded) > MAX_PNG_BYTES:
        raise InvalidPngImageError("Image is empty or exceeds 2 MB maximum size")

    if not decoded.startswith(PNG_MAGIC):
        raise InvalidPngImageError("Invalid PNG header signature")

    return decoded


class SelfHostedHandwritingRecognizer:
    """
    Executes self-hosted open-source Devanagari/English line recognition strictly in memory.

    Supported open-source backends (configured via HANDWRITING_BACKEND):
    - `tesseract`: Apache-2.0 Tesseract 5 LSTM with `hin` / `eng` traineddata piped via stdin (no temp file).
    - `trocr`: MIT/Apache-2.0 HuggingFace TrOCR / Indic-TrOCR loaded from local `HANDWRITING_MODEL_PATH`.
    - `auto` (default): tries `trocr` (if HANDWRITING_MODEL_PATH is configured), then `tesseract` if installed.
    """

    def __init__(
        self,
        backend: Optional[str] = None,
        model_path: Optional[str] = None,
    ) -> None:
        self.backend = (backend or os.getenv("HANDWRITING_BACKEND") or "auto").strip().lower()
        self.model_path = (model_path or os.getenv("HANDWRITING_MODEL_PATH") or "").strip()

    def _run_tesseract_stdin(self, png_bytes: bytes, lang: SupportedLang) -> Optional[str]:
        binary = shutil.which("tesseract")
        if not binary:
            return None

        tess_lang = "hin" if lang == "hi" else "eng"
        try:
            proc = subprocess.run(
                [binary, "stdin", "stdout", "-l", tess_lang, "--psm", "7", "--oem", "1"],
                input=png_bytes,
                capture_output=True,
                timeout=12,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired):
            return None

        if proc.returncode != 0:
            return None
        return proc.stdout.decode("utf-8", errors="ignore").strip()

    def _run_local_trocr(self, png_bytes: bytes, lang: SupportedLang) -> Optional[str]:
        if not self.model_path or not os.path.isdir(self.model_path):
            return None
        try:
            import io
            from PIL import Image  # type: ignore
            from transformers import TrOCRProcessor, VisionEncoderDecoderModel  # type: ignore
        except ImportError:
            return None

        with io.BytesIO(png_bytes) as buf:
            image = Image.open(buf).convert("RGB")
            processor = TrOCRProcessor.from_pretrained(self.model_path, local_files_only=True)
            model = VisionEncoderDecoderModel.from_pretrained(self.model_path, local_files_only=True)
            pixel_values = processor(images=image, return_tensors="pt").pixel_values
            generated_ids = model.generate(pixel_values, max_new_tokens=96)
            text = processor.batch_decode(generated_ids, skip_special_tokens=True)[0]
            return str(text).strip()

    def recognize(self, image_base64: str, lang: SupportedLang = "hi") -> HandwritingRecognitionResult:
        started = time.perf_counter()
        png_bytes = decode_and_validate_png(image_base64)
        try:
            text: Optional[str] = None
            engine: Optional[str] = None

            if self.backend in ("auto", "trocr") and self.model_path:
                text = self._run_local_trocr(png_bytes, lang)
                if text is not None:
                    engine = "indic-trocr-local"

            if text is None and self.backend in ("auto", "tesseract"):
                text = self._run_tesseract_stdin(png_bytes, lang)
                if text is not None:
                    engine = f"tesseract-lstm-{'hin' if lang == 'hi' else 'eng'}"

            if text is None or engine is None:
                raise HandwritingBackendUnavailableError(
                    "Self-hosted handwriting recognition model is not configured on this worker"
                )

            cleaned = " ".join(text.split())
            latency_ms = max(1, int((time.perf_counter() - started) * 1000))
            return HandwritingRecognitionResult(
                text=cleaned,
                lang=lang,
                engine=engine,
                latency_ms=latency_ms,
                stored=False,
            )
        finally:
            # Explicitly drop reference to in-memory image bytes (zero storage guarantee)
            del png_bytes


default_handwriting_recognizer = SelfHostedHandwritingRecognizer()
