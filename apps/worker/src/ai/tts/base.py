from abc import ABC, abstractmethod
from pydantic import BaseModel, Field
from typing import Literal, Optional

class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1)
    language: Literal["en", "hi"] = "en"
    voice_gender: Literal["female", "male"] = "female"
    speaking_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    sample_rate: int = 24000

class TTSResponse(BaseModel):
    audio_bytes: bytes = Field(repr=False)
    audio_format: Literal["mp3", "wav"] = "wav"
    duration_seconds: float
    sample_rate: int
    rtf: float  # Real Time Factor: generation_time / audio_duration
    engine_name: str
    estimated_cost_usd: float

class BaseTTSAdapter(ABC):
    @property
    @abstractmethod
    def name(self) -> str:
        pass

    @property
    @abstractmethod
    def cost_per_1k_chars_usd(self) -> float:
        pass

    @abstractmethod
    async def synthesize(self, request: TTSRequest) -> TTSResponse:
        pass
