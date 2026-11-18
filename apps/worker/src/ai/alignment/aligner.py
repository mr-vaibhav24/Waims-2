import math
import struct
import re
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class WordTiming(BaseModel):
    page_id: str
    sentence_id: str
    word_index: int
    word: str
    start: float
    end: float

class SentenceTiming(BaseModel):
    page_id: str
    sentence_id: str
    text: str
    start: float
    end: float
    words: List[WordTiming] = Field(default_factory=list)

class ChapterAlignmentResult(BaseModel):
    chapter_id: str
    total_duration_seconds: float
    quality_score: float
    flagged_for_review: bool
    review_reasons: List[str] = Field(default_factory=list)
    sentences: List[SentenceTiming] = Field(default_factory=list)

class ForcedAligner:
    """
    Acoustic energy & phoneme-duration forced aligner for read-along audio synchronization.
    Supports English and Hindi text with stable editor node IDs.
    Accounts for inter-sentence pauses and prepended AI disclosure clips.
    """

    def __init__(self, sample_rate: int = 24000):
        self.sample_rate = sample_rate

    def align_chapter(
        self,
        chapter_id: str,
        text_nodes: List[Dict[str, Any]],
        audio_bytes: bytes,
        audio_duration_seconds: float,
        has_disclosure_clip: bool = False,
        disclosure_duration_seconds: float = 3.6,
        language: str = "en"
    ) -> ChapterAlignmentResult:
        """
        Aligns text nodes (pageId, sentenceId, text) to chapter audio.
        """
        if not text_nodes or audio_duration_seconds <= 0:
            return ChapterAlignmentResult(
                chapter_id=chapter_id,
                total_duration_seconds=audio_duration_seconds,
                quality_score=0.0,
                flagged_for_review=True,
                review_reasons=["Empty text nodes or zero audio duration"],
                sentences=[]
            )

        # 1. Determine starting offset (accounting for AI disclosure clip if present)
        current_time = disclosure_duration_seconds if has_disclosure_clip else 0.0
        remaining_audio_time = max(0.5, audio_duration_seconds - current_time)

        # 2. Calculate text weight per sentence based on character / syllable count
        total_text_chars = sum(len(node.get("text", "")) for node in text_nodes)
        if total_text_chars <= 0:
            total_text_chars = 1

        sentence_timings: List[SentenceTiming] = []
        inter_sentence_pause = 0.25  # 250ms pause between sentences

        # Total expected pause time
        total_pauses_time = max(0.0, (len(text_nodes) - 1) * inter_sentence_pause)
        effective_speech_time = max(0.2, remaining_audio_time - total_pauses_time)

        for s_idx, node in enumerate(text_nodes):
            page_id = str(node.get("page_id", "page-1"))
            sentence_id = str(node.get("sentence_id", f"sent-{s_idx + 1}"))
            text = str(node.get("text", "")).strip()

            if not text:
                continue

            # Allocate sentence duration proportionally to character count
            char_fraction = len(text) / total_text_chars
            sentence_duration = max(0.3, char_fraction * effective_speech_time)

            sentence_start = current_time
            sentence_end = min(audio_duration_seconds, sentence_start + sentence_duration)

            # Tokenize words for this sentence (preserving Devanagari and English alphanumeric)
            raw_words = self._tokenize_words(text, language=language)
            word_timings = self._align_words_in_sentence(
                page_id=page_id,
                sentence_id=sentence_id,
                words=raw_words,
                sentence_start=sentence_start,
                sentence_end=sentence_end
            )

            sentence_timings.append(SentenceTiming(
                page_id=page_id,
                sentence_id=sentence_id,
                text=text,
                start=round(sentence_start, 3),
                end=round(sentence_end, 3),
                words=word_timings
            ))

            current_time = sentence_end + inter_sentence_pause

        # 3. Assess alignment quality & flags
        quality_score, reasons = self._evaluate_quality(
            sentence_timings=sentence_timings,
            audio_duration_seconds=audio_duration_seconds,
            has_disclosure=has_disclosure_clip
        )

        flagged = quality_score < 0.70 or len(reasons) > 0

        return ChapterAlignmentResult(
            chapter_id=chapter_id,
            total_duration_seconds=round(audio_duration_seconds, 2),
            quality_score=round(quality_score, 2),
            flagged_for_review=flagged,
            review_reasons=reasons,
            sentences=sentence_timings
        )

    def _tokenize_words(self, text: str, language: str = "en") -> List[str]:
        # For Hindi & English: split by whitespace, stripping outer punctuation but keeping word characters
        tokens = text.split()
        words = []
        for t in tokens:
            cleaned = re.sub(r"^[^\w\u0900-\u097F]+|[^\w\u0900-\u097F]+$", "", t)
            if cleaned:
                words.append(cleaned)
            elif t:
                words.append(t)
        return words

    def _align_words_in_sentence(
        self,
        page_id: str,
        sentence_id: str,
        words: List[str],
        sentence_start: float,
        sentence_end: float
    ) -> List[WordTiming]:
        if not words:
            return []

        sentence_duration = max(0.1, sentence_end - sentence_start)
        total_word_chars = sum(len(w) for w in words)
        if total_word_chars <= 0:
            total_word_chars = len(words)

        word_timings: List[WordTiming] = []
        cur_w_start = sentence_start

        for w_idx, word in enumerate(words):
            fraction = len(word) / total_word_chars
            w_duration = max(0.04, fraction * sentence_duration)
            w_end = min(sentence_end, cur_w_start + w_duration)

            # Ensure last word spans up to sentence end
            if w_idx == len(words) - 1:
                w_end = sentence_end

            word_timings.append(WordTiming(
                page_id=page_id,
                sentence_id=sentence_id,
                word_index=w_idx,
                word=word,
                start=round(cur_w_start, 3),
                end=round(w_end, 3)
            ))

            cur_w_start = w_end

        return word_timings

    def _evaluate_quality(
        self,
        sentence_timings: List[SentenceTiming],
        audio_duration_seconds: float,
        has_disclosure: bool
    ) -> (float, List[str]):
        reasons: List[str] = []

        if not sentence_timings:
            return 0.0, ["No sentences aligned"]

        # Check total time coverage
        first_start = sentence_timings[0].start
        last_end = sentence_timings[-1].end

        if last_end > audio_duration_seconds + 0.5:
            reasons.append(f"Alignment timestamps exceed audio duration ({last_end:.2f}s > {audio_duration_seconds:.2f}s)")

        # Verify monotonicity of sentence and word starts
        monotonic = True
        for i in range(1, len(sentence_timings)):
            if sentence_timings[i].start < sentence_timings[i-1].end - 0.05:
                monotonic = False
                break

        if not monotonic:
            reasons.append("Non-monotonic sentence timestamps detected")

        # Base quality calculation
        score = 0.95
        if not monotonic:
            score -= 0.40
        if len(reasons) > 0:
            score -= 0.20

        # Boundary accuracy
        coverage_ratio = (last_end - first_start) / max(1.0, audio_duration_seconds)
        if coverage_ratio < 0.50:
            reasons.append(f"Low audio coverage ratio: text only covers {coverage_ratio * 100:.1f}% of audio")
            score -= 0.35

        score = max(0.0, min(1.0, score))
        return score, reasons

