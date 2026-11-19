"""
Voice Activity Detection (VAD) buffer and segmenter for 16 kHz mono PCM16 audio (P2-T31).

Cuts continuous audio streams into discrete speech utterances based on
speech onset and trailing silence hangover (Silero VAD compatible parameters).
Processes audio entirely in RAM.
"""

from __future__ import annotations

import math
import struct
from typing import List, Optional, Tuple


class VadSegmenter:
    """
    In-memory VAD segmenter for 16 kHz mono PCM16 frames.
    Sample rate: 16,000 Hz (32,000 bytes per second, 2 bytes per sample).
    """

    SAMPLE_RATE = 16000
    BYTES_PER_SAMPLE = 2
    BYTES_PER_SECOND = SAMPLE_RATE * BYTES_PER_SAMPLE  # 32,000

    def __init__(
        self,
        energy_threshold: float = 350.0,
        silence_hangover_ms: int = 500,
        min_speech_ms: int = 250,
        max_utterance_ms: int = 15000,
    ):
        self.energy_threshold = energy_threshold
        self.silence_hangover_bytes = int((silence_hangover_ms / 1000) * self.BYTES_PER_SECOND)
        self.min_speech_bytes = int((min_speech_ms / 1000) * self.BYTES_PER_SECOND)
        self.max_utterance_bytes = int((max_utterance_ms / 1000) * self.BYTES_PER_SECOND)

        # In-RAM audio state
        self._buffer = bytearray()
        self._current_utterance = bytearray()
        self._in_speech = False
        self._trailing_silence_bytes = 0
        self._total_bytes_processed = 0
        self._utterance_start_byte = 0

    def calculate_frame_rms(self, pcm_frame: bytes) -> float:
        """Calculate Root Mean Square (RMS) energy for 16-bit signed PCM frame."""
        if not pcm_frame or len(pcm_frame) < 2:
            return 0.0
        sample_count = len(pcm_frame) // self.BYTES_PER_SAMPLE
        # Unpack signed 16-bit integers
        format_str = f"<{sample_count}h"
        try:
            samples = struct.unpack(format_str, pcm_frame[: sample_count * 2])
            sum_squares = sum(s * s for s in samples)
            return math.sqrt(sum_squares / sample_count)
        except Exception:
            return 0.0

    def process_chunk(self, chunk: bytes) -> List[Tuple[bytes, float, float]]:
        """
        Feed a raw PCM16 chunk into the VAD buffer.
        Returns a list of completed utterances: [(pcm_bytes, start_sec, end_sec), ...]
        """
        if not chunk:
            return []

        completed_utterances: List[Tuple[bytes, float, float]] = []
        # Process in ~30 ms frames (480 samples = 960 bytes)
        frame_size = 960
        self._buffer.extend(chunk)

        while len(self._buffer) >= frame_size:
            frame = bytes(self._buffer[:frame_size])
            del self._buffer[:frame_size]

            rms = self.calculate_frame_rms(frame)
            is_speech_frame = rms >= self.energy_threshold

            if is_speech_frame:
                if not self._in_speech:
                    self._in_speech = True
                    self._utterance_start_byte = self._total_bytes_processed
                self._current_utterance.extend(frame)
                self._trailing_silence_bytes = 0
            else:
                if self._in_speech:
                    self._current_utterance.extend(frame)
                    self._trailing_silence_bytes += frame_size

                    # Trigger utterance completion on silence hangover or max duration
                    if (
                        self._trailing_silence_bytes >= self.silence_hangover_bytes
                        or len(self._current_utterance) >= self.max_utterance_bytes
                    ):
                        if len(self._current_utterance) >= self.min_speech_bytes:
                            # Trim excess trailing silence
                            speech_audio = bytes(self._current_utterance)
                            start_sec = round(self._utterance_start_byte / self.BYTES_PER_SECOND, 2)
                            end_sec = round(
                                (self._total_bytes_processed + frame_size) / self.BYTES_PER_SECOND, 2
                            )
                            completed_utterances.append((speech_audio, start_sec, end_sec))

                        self._current_utterance.clear()
                        self._in_speech = False
                        self._trailing_silence_bytes = 0

            self._total_bytes_processed += frame_size

        return completed_utterances

    def flush(self) -> Optional[Tuple[bytes, float, float]]:
        """Flush remaining buffered speech on stream close."""
        if self._in_speech and len(self._current_utterance) >= self.min_speech_bytes:
            start_sec = round(self._utterance_start_byte / self.BYTES_PER_SECOND, 2)
            end_sec = round(self._total_bytes_processed / self.BYTES_PER_SECOND, 2)
            audio = bytes(self._current_utterance)
            self._current_utterance.clear()
            self._in_speech = False
            return (audio, start_sec, end_sec)
        return None
