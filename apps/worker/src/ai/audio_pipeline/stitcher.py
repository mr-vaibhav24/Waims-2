import math
import struct
from typing import List, Dict, Any
from pydantic import BaseModel, Field

class StitchResult(BaseModel):
    audio_bytes: bytes = Field(repr=False)
    audio_format: str = "wav"
    duration_seconds: float
    sample_rate: int
    total_chunks: int
    waveform: List[float] = Field(default_factory=list)

class AudioStitcher:
    """
    Stitches individual audio chunks into seamless chapter files.
    Inserts configurable inter-sentence (250ms) and inter-paragraph (600ms) silence.
    Applies RMS loudness normalization and extracts visual waveform peaks.
    """

    def __init__(self, sample_rate: int = 24000):
        self.sample_rate = sample_rate

    def create_silence(self, duration_ms: int) -> List[int]:
        num_samples = int((duration_ms / 1000.0) * self.sample_rate)
        return [0] * num_samples

    def extract_pcm_samples(self, wav_bytes: bytes) -> List[int]:
        """
        Parses 16-bit mono PCM bytes (either with WAV RIFF header or raw PCM)
        and extracts signed integer sample values.
        """
        if not wav_bytes:
            return []

        # If it has a RIFF WAV header
        if len(wav_bytes) >= 44 and wav_bytes[:4] == b"RIFF":
            idx = 12
            data_offset = -1
            data_size = 0
            while idx + 8 <= len(wav_bytes):
                chunk_id = wav_bytes[idx:idx+4]
                size = struct.unpack("<I", wav_bytes[idx+4:idx+8])[0]
                if chunk_id == b"data":
                    data_offset = idx + 8
                    data_size = size
                    break
                idx += 8 + size

            if data_offset == -1:
                data_offset = 44
                data_size = len(wav_bytes) - 44

            num_samples = min(data_size, len(wav_bytes) - data_offset) // 2
            samples = []
            for i in range(num_samples):
                val = struct.unpack("<h", wav_bytes[data_offset + i*2 : data_offset + (i+1)*2])[0]
                samples.append(val)
            return samples

        # Raw 16-bit mono PCM without RIFF header
        num_samples = len(wav_bytes) // 2
        samples = []
        for i in range(num_samples):
            val = struct.unpack("<h", wav_bytes[i*2 : (i+1)*2])[0]
            samples.append(val)
        return samples

    def stitch_chunks(
        self,
        chunks_audio: List[Dict[str, Any]],
        sentence_silence_ms: int = 250,
        paragraph_silence_ms: int = 600,
        normalize_target_rms: float = 0.20
    ) -> StitchResult:
        """
        Combines audio chunks into a single chapter track with silence padding.
        """
        all_samples: List[int] = []

        sentence_silence = self.create_silence(sentence_silence_ms)
        paragraph_silence = self.create_silence(paragraph_silence_ms)

        for i, item in enumerate(chunks_audio):
            wav_bytes = item.get("audio_bytes", b"")
            is_paragraph_end = item.get("is_paragraph_end", False)

            samples = self.extract_pcm_samples(wav_bytes)
            all_samples.extend(samples)

            # Insert silence if not last chunk
            if i < len(chunks_audio) - 1:
                if is_paragraph_end:
                    all_samples.extend(paragraph_silence)
                else:
                    all_samples.extend(sentence_silence)

        if not all_samples:
            all_samples = self.create_silence(500)

        # Loudness Normalization (RMS scaling)
        normalized_samples = self._normalize_loudness(all_samples, target_rms=normalize_target_rms)

        # Generate waveform for UI visualizer (100 bins)
        waveform = self._compute_waveform(normalized_samples, num_points=100)

        duration = len(normalized_samples) / self.sample_rate
        out_wav = self._build_wav(normalized_samples, self.sample_rate)

        return StitchResult(
            audio_bytes=out_wav,
            audio_format="wav",
            duration_seconds=round(duration, 2),
            sample_rate=self.sample_rate,
            total_chunks=len(chunks_audio),
            waveform=waveform
        )

    def _normalize_loudness(self, samples: List[int], target_rms: float = 0.20) -> List[int]:
        if not samples:
            return samples

        # Calculate current RMS
        sum_squares = sum((s / 32768.0) ** 2 for s in samples)
        current_rms = math.sqrt(sum_squares / len(samples))

        if current_rms <= 0.001:
            return samples

        gain = target_rms / current_rms
        # Limit max gain to prevent excessive noise amplification
        gain = min(gain, 4.0)

        normalized = []
        for s in samples:
            scaled = int(s * gain)
            # Hard clip prevention
            clipped = max(-32767, min(32767, scaled))
            normalized.append(clipped)

        return normalized

    def _compute_waveform(self, samples: List[int], num_points: int = 100) -> List[float]:
        if not samples:
            return [0.0] * num_points

        points: List[float] = []
        step = max(1, len(samples) // num_points)

        for i in range(num_points):
            start = i * step
            end = min(len(samples), start + step)
            if start >= len(samples):
                points.append(0.0)
                continue

            window = samples[start:end]
            peak = max(abs(s) for s in window) / 32768.0
            points.append(round(min(1.0, peak), 3))

        return points

    def _build_wav(self, samples: List[int], sample_rate: int) -> bytes:
        num_samples = len(samples)
        data_size = num_samples * 2
        chunk_size = 36 + data_size

        header = bytearray()
        header.extend(b"RIFF")
        header.extend(struct.pack("<I", chunk_size))
        header.extend(b"WAVE")
        header.extend(b"fmt ")
        header.extend(struct.pack("<I", 16))
        header.extend(struct.pack("<H", 1))  # PCM
        header.extend(struct.pack("<H", 1))  # Mono
        header.extend(struct.pack("<I", sample_rate))
        header.extend(struct.pack("<I", sample_rate * 2))
        header.extend(struct.pack("<H", 2))
        header.extend(struct.pack("<H", 16))
        header.extend(b"data")
        header.extend(struct.pack("<I", data_size))

        data = bytearray()
        for s in samples:
            data.extend(struct.pack("<h", s))

        return bytes(header + data)
