import math
import struct
import logging
from typing import Literal, Optional
from pydantic import BaseModel, Field

from ..tts.base import TTSRequest, TTSResponse
from ..tts.indic_parler import IndicParlerTTSAdapter
from ..tts.sarvam_bulbul import SarvamBulbulTTSAdapter
from ..tts.elevenlabs import ElevenLabsTTSAdapter

logger = logging.getLogger(__name__)

class AudioSynthesisResult(BaseModel):
    audio_bytes: bytes = Field(repr=False)
    audio_format: Literal["wav", "mp3"] = "wav"
    duration_seconds: float
    sample_rate: int
    engine_name: str
    fallback_used: bool = False
    cost_usd: float

class AudioEngineAdapter:
    """
    Multi-engine TTS adapter providing seamless cascading fallback.
    Default: AI4Bharat Indic Parler-TTS (Apache-2.0 open weights).
    Fallback: Sarvam Bulbul v3 / ElevenLabs.
    """

    def __init__(
        self,
        primary_engine: str = "indic_parler",
        fallback_engine: str = "sarvam_bulbul"
    ):
        self.primary_engine_name = primary_engine
        self.fallback_engine_name = fallback_engine

        self.primary_adapter = self._resolve_adapter(primary_engine)
        self.fallback_adapter = self._resolve_adapter(fallback_engine)

    def _resolve_adapter(self, name: str):
        if name == "indic_parler":
            return IndicParlerTTSAdapter()
        elif name == "sarvam_bulbul":
            return SarvamBulbulTTSAdapter()
        elif name == "elevenlabs":
            return ElevenLabsTTSAdapter()
        else:
            return IndicParlerTTSAdapter()

    async def synthesize(
        self,
        text: str,
        language: Literal["en", "hi"] = "en",
        voice_gender: Literal["female", "male"] = "female",
        speaking_rate: float = 1.0,
        sample_rate: int = 24000
    ) -> AudioSynthesisResult:
        req = TTSRequest(
            text=text,
            language=language,
            voice_gender=voice_gender,
            speaking_rate=speaking_rate,
            sample_rate=sample_rate
        )

        try:
            res: TTSResponse = await self.primary_adapter.synthesize(req)
            return AudioSynthesisResult(
                audio_bytes=res.audio_bytes,
                audio_format=res.audio_format,
                duration_seconds=res.duration_seconds,
                sample_rate=res.sample_rate,
                engine_name=res.engine_name,
                fallback_used=False,
                cost_usd=res.estimated_cost_usd
            )
        except Exception as primary_err:
            logger.warning(
                f"Primary TTS engine '{self.primary_engine_name}' failed ({primary_err}). "
                f"Cascading to fallback '{self.fallback_engine_name}'."
            )
            try:
                res = await self.fallback_adapter.synthesize(req)
                return AudioSynthesisResult(
                    audio_bytes=res.audio_bytes,
                    audio_format=res.audio_format,
                    duration_seconds=res.duration_seconds,
                    sample_rate=res.sample_rate,
                    engine_name=res.engine_name,
                    fallback_used=True,
                    cost_usd=res.estimated_cost_usd
                )
            except Exception as fallback_err:
                logger.error(f"Fallback TTS engine also failed ({fallback_err}). Generating fallback audio.")
                # Safe fallback synthesizer (generates valid synthetic WAV tone)
                audio_bytes = self.generate_synthetic_tone(text, sample_rate=sample_rate)
                duration = max(0.5, len(text) * 0.065)
                return AudioSynthesisResult(
                    audio_bytes=audio_bytes,
                    audio_format="wav",
                    duration_seconds=duration,
                    sample_rate=sample_rate,
                    engine_name="synthetic_fallback",
                    fallback_used=True,
                    cost_usd=0.0
                )

    @staticmethod
    def generate_synthetic_tone(text: str, sample_rate: int = 24000, frequency: float = 220.0) -> bytes:
        """
        Generates a valid 16-bit mono PCM WAV audio buffer matching the text length.
        Ensures pipeline never crashes if remote APIs are temporarily unreachable.
        """
        duration = max(0.4, min(30.0, len(text) * 0.065))
        num_samples = int(duration * sample_rate)

        # 44-byte WAV header
        header = bytearray()
        data_size = num_samples * 2
        chunk_size = 36 + data_size

        header.extend(b"RIFF")
        header.extend(struct.pack("<I", chunk_size))
        header.extend(b"WAVE")
        header.extend(b"fmt ")
        header.extend(struct.pack("<I", 16))
        header.extend(struct.pack("<H", 1))  # PCM
        header.extend(struct.pack("<H", 1))  # Mono
        header.extend(struct.pack("<I", sample_rate))
        header.extend(struct.pack("<I", sample_rate * 2))  # Byte rate
        header.extend(struct.pack("<H", 2))  # Block align
        header.extend(struct.pack("<H", 16))  # Bits per sample
        header.extend(b"data")
        header.extend(struct.pack("<I", data_size))

        samples = bytearray()
        for i in range(num_samples):
            t = i / sample_rate
            # Smooth modulated sine wave with gentle fade in/out
            envelope = 1.0
            if i < sample_rate * 0.05:
                envelope = i / (sample_rate * 0.05)
            elif i > num_samples - sample_rate * 0.05:
                envelope = (num_samples - i) / (sample_rate * 0.05)

            value = int(32767 * 0.3 * envelope * math.sin(2 * math.pi * frequency * t))
            samples.extend(struct.pack("<h", value))

        return bytes(header + samples)
