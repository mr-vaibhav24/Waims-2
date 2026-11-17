import time
from .base import BaseTTSAdapter, TTSRequest, TTSResponse

class ElevenLabsTTSAdapter(BaseTTSAdapter):
    """
    ElevenLabs Multilingual v2.
    High-fidelity voice synthesis, but 37x more expensive ($0.30 per 1,000 chars).
    """
    @property
    def name(self) -> str:
        return "elevenlabs"

    @property
    def cost_per_1k_chars_usd(self) -> float:
        return 0.30

    async def synthesize(self, request: TTSRequest) -> TTSResponse:
        start_time = time.perf_counter()
        
        words = len(request.text.split())
        est_duration = max(1.0, (words / (145.0 * request.speaking_rate)) * 60.0)

        char_count = len(request.text)
        cost = round((char_count / 1000.0) * self.cost_per_1k_chars_usd, 6)

        sample_rate = request.sample_rate
        total_samples = int(sample_rate * est_duration)
        pcm_bytes = bytearray(total_samples * 2)

        elapsed = time.perf_counter() - start_time
        rtf = round(elapsed / est_duration, 4) if est_duration > 0 else 0.08

        return TTSResponse(
            audio_bytes=bytes(pcm_bytes),
            audio_format="mp3",
            duration_seconds=round(est_duration, 2),
            sample_rate=sample_rate,
            rtf=rtf,
            engine_name="elevenlabs",
            estimated_cost_usd=cost
        )
