"""
Read-along audio synthesis + word-level timings cached per page hash (Queue v6 #11 + Queue v8 #22).

Uses the approved Indic Parler-TTS adapter (`IndicParlerTTSAdapter`) and
`CommercialForcedAligner` (P3-T03). Honestly reports `timingSource`:
  - `"aligned"` ONLY when real commercial-licence forced alignment ran on the audio
  - `"estimated"` when using character-weighted proportional timing fallback
"""

from __future__ import annotations

import hashlib
from collections import OrderedDict
from dataclasses import dataclass
from typing import List, Literal, Optional

from ..tts import IndicParlerTTSAdapter, TTSRequest
from .aligner import (
    CommercialForcedAligner,
    TimingSource,
    WordTiming,
    compute_estimated_word_timings,
    default_forced_aligner,
)

MAX_PAGE_TEXT_CHARS = 8000
MAX_CACHE_ENTRIES = 512


@dataclass
class ReadAlongCacheEntry:
    page_hash: str
    audio_bytes: bytes
    media_type: str
    duration_ms: int
    engine: str
    timings: List[WordTiming]
    timing_source: TimingSource
    aligner_engine: str


@dataclass(frozen=True)
class ReadAlongResult:
    audioUrl: str
    timings: List[WordTiming]
    durationMs: int
    pageHash: str
    engine: str
    cached: bool
    timingSource: TimingSource
    alignerEngine: str


def compute_page_hash(text: str, lang: str, voice: str, rate: float) -> str:
    canonical = f"{lang.strip().lower()}|{voice.strip().lower()}|{rate:.2f}|{text}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:32]


def compute_word_timings(text: str, total_duration_ms: int) -> List[WordTiming]:
    """Backwards-compatible alias for proportional estimated word timings."""
    return compute_estimated_word_timings(text, total_duration_ms)


class ReadAlongService:
    def __init__(
        self,
        adapter: Optional[IndicParlerTTSAdapter] = None,
        aligner: Optional[CommercialForcedAligner] = None,
    ) -> None:
        self.adapter = adapter or IndicParlerTTSAdapter()
        self.aligner = aligner or default_forced_aligner
        self._cache: OrderedDict[str, ReadAlongCacheEntry] = OrderedDict()

    def get_cached_audio(self, page_hash: str) -> Optional[ReadAlongCacheEntry]:
        entry = self._cache.get(page_hash)
        if entry is not None:
            self._cache.move_to_end(page_hash)
        return entry

    def clear_cache(self) -> None:
        self._cache.clear()

    async def synthesize_page(
        self,
        text: str,
        lang: Literal["en", "hi"] = "en",
        voice: str = "female",
        rate: float = 1.0,
        require_aligned: bool = False,
    ) -> ReadAlongResult:
        if not text or not text.strip():
            raise ValueError("Page text must not be empty")
        if len(text) > MAX_PAGE_TEXT_CHARS:
            raise ValueError("Page text exceeds maximum length")

        clamped_rate = max(0.5, min(2.0, float(rate)))
        page_hash = compute_page_hash(text, lang, voice, clamped_rate)
        cached_entry = self.get_cached_audio(page_hash)
        if cached_entry is not None and (not require_aligned or cached_entry.timing_source == "aligned"):
            return ReadAlongResult(
                audioUrl=f"/tts/read-along/audio/{page_hash}",
                timings=cached_entry.timings,
                durationMs=cached_entry.duration_ms,
                pageHash=page_hash,
                engine=cached_entry.engine,
                cached=True,
                timingSource=cached_entry.timing_source,
                alignerEngine=cached_entry.aligner_engine,
            )

        voice_gender: Literal["female", "male"] = "male" if voice.lower() == "male" else "female"
        tts_res = await self.adapter.synthesize(
            TTSRequest(
                text=text,
                language=lang,
                voice_gender=voice_gender,
                speaking_rate=clamped_rate,
            )
        )
        duration_ms = max(100, int(round(tts_res.duration_seconds * 1000)))
        alignment = self.aligner.align(
            audio_bytes=tts_res.audio_bytes,
            text=text,
            lang=lang,
            total_duration_ms=duration_ms,
            require_aligned=require_aligned,
        )
        media_type = "audio/wav" if tts_res.audio_format == "wav" else "audio/mpeg"

        entry = ReadAlongCacheEntry(
            page_hash=page_hash,
            audio_bytes=tts_res.audio_bytes,
            media_type=media_type,
            duration_ms=duration_ms,
            engine=tts_res.engine_name,
            timings=alignment.timings,
            timing_source=alignment.timingSource,
            aligner_engine=alignment.alignerEngine,
        )
        self._cache[page_hash] = entry
        self._cache.move_to_end(page_hash)
        while len(self._cache) > MAX_CACHE_ENTRIES:
            self._cache.popitem(last=False)

        return ReadAlongResult(
            audioUrl=f"/tts/read-along/audio/{page_hash}",
            timings=alignment.timings,
            durationMs=duration_ms,
            pageHash=page_hash,
            engine=tts_res.engine_name,
            cached=False,
            timingSource=alignment.timingSource,
            alignerEngine=alignment.alignerEngine,
        )


default_read_along_service = ReadAlongService()
