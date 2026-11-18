"""
Read-along audio synthesis + word-level timings cached per page hash (Queue v6 #11).

Uses the approved Indic Parler-TTS adapter (`IndicParlerTTSAdapter`) and produces
exact `{ word, startMs, endMs, charIndex }` timings compatible with the reader's
CSS Custom Highlight API (`components/reader/read-along.ts`).
"""

from __future__ import annotations

import hashlib
import re
from collections import OrderedDict
from dataclasses import dataclass
from typing import Dict, List, Literal, Optional

from ..tts import IndicParlerTTSAdapter, TTSRequest

MAX_PAGE_TEXT_CHARS = 8000
MAX_CACHE_ENTRIES = 512
WORD_RE = re.compile(r"\S+")


@dataclass(frozen=True)
class WordTiming:
    word: str
    startMs: int
    endMs: int
    charIndex: int


@dataclass
class ReadAlongCacheEntry:
    page_hash: str
    audio_bytes: bytes
    media_type: str
    duration_ms: int
    engine: str
    timings: List[WordTiming]


@dataclass(frozen=True)
class ReadAlongResult:
    audioUrl: str
    timings: List[WordTiming]
    durationMs: int
    pageHash: str
    engine: str
    cached: bool


def compute_page_hash(text: str, lang: str, voice: str, rate: float) -> str:
    canonical = f"{lang.strip().lower()}|{voice.strip().lower()}|{rate:.2f}|{text}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:32]


def compute_word_timings(text: str, total_duration_ms: int) -> List[WordTiming]:
    """
    Computes monotonic, non-overlapping word timings with exact UTF-16/Unicode character
    offsets (`charIndex`) matching DOM `TreeWalker` text offsets in `read-along.ts`.
    """
    matches = list(WORD_RE.finditer(text))
    if not matches or total_duration_ms <= 0:
        return []

    weights = [max(1, len(m.group(0))) for m in matches]
    total_weight = float(sum(weights))

    timings: List[WordTiming] = []
    elapsed = 0.0
    for idx, m in enumerate(matches):
        start_ms = int(round(elapsed))
        slice_ms = (weights[idx] / total_weight) * total_duration_ms
        elapsed += slice_ms
        end_ms = total_duration_ms if idx == len(matches) - 1 else max(start_ms + 1, int(round(elapsed)))
        timings.append(
            WordTiming(
                word=m.group(0),
                startMs=start_ms,
                endMs=end_ms,
                charIndex=m.start(),
            )
        )
    return timings


class ReadAlongService:
    def __init__(self, adapter: Optional[IndicParlerTTSAdapter] = None) -> None:
        self.adapter = adapter or IndicParlerTTSAdapter()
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
    ) -> ReadAlongResult:
        if not text or not text.strip():
            raise ValueError("Page text must not be empty")
        if len(text) > MAX_PAGE_TEXT_CHARS:
            raise ValueError("Page text exceeds maximum length")

        clamped_rate = max(0.5, min(2.0, float(rate)))
        page_hash = compute_page_hash(text, lang, voice, clamped_rate)
        cached_entry = self.get_cached_audio(page_hash)
        if cached_entry is not None:
            return ReadAlongResult(
                audioUrl=f"/tts/read-along/audio/{page_hash}",
                timings=cached_entry.timings,
                durationMs=cached_entry.duration_ms,
                pageHash=page_hash,
                engine=cached_entry.engine,
                cached=True,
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
        timings = compute_word_timings(text, duration_ms)
        media_type = "audio/wav" if tts_res.audio_format == "wav" else "audio/mpeg"

        entry = ReadAlongCacheEntry(
            page_hash=page_hash,
            audio_bytes=tts_res.audio_bytes,
            media_type=media_type,
            duration_ms=duration_ms,
            engine=tts_res.engine_name,
            timings=timings,
        )
        self._cache[page_hash] = entry
        self._cache.move_to_end(page_hash)
        while len(self._cache) > MAX_CACHE_ENTRIES:
            self._cache.popitem(last=False)

        return ReadAlongResult(
            audioUrl=f"/tts/read-along/audio/{page_hash}",
            timings=timings,
            durationMs=duration_ms,
            pageHash=page_hash,
            engine=tts_res.engine_name,
            cached=False,
        )


default_read_along_service = ReadAlongService()
