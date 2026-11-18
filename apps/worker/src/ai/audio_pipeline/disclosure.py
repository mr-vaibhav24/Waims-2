import logging
from typing import Literal
from .engine_adapter import AudioEngineAdapter, AudioSynthesisResult

logger = logging.getLogger(__name__)

class AIDisclosureGenerator:
    """
    Mandatory India IT Rules 2026 Spoken AI Disclosure Generator.
    Ensures every audio output contains a spoken transparency statement.
    """

    DISCLOSURE_TEXTS = {
        "en": "This audio was generated using artificial intelligence on the WAIMS Publishing Platform.",
        "hi": "यह ऑडियो WAIMS पब्लिशिंग प्लेटफॉर्म पर कृत्रिम बुद्धिमत्ता (AI) तकनीक द्वारा तैयार किया गया है।"
    }

    @classmethod
    def get_disclosure_text(cls, language: str = "en") -> str:
        return cls.DISCLOSURE_TEXTS.get(language, cls.DISCLOSURE_TEXTS["en"])

    @classmethod
    async def generate_disclosure_clip(
        cls,
        language: Literal["en", "hi"] = "en",
        adapter: AudioEngineAdapter = None,
        voice_gender: Literal["female", "male"] = "female",
        sample_rate: int = 24000
    ) -> AudioSynthesisResult:
        if adapter is None:
            adapter = AudioEngineAdapter()

        text = cls.get_disclosure_text(language)
        logger.info(f"Generating India IT Rules 2026 AI disclosure clip for language={language}")

        result = await adapter.synthesize(
            text=text,
            language=language,
            voice_gender=voice_gender,
            speaking_rate=0.95,  # Clear, deliberate articulation
            sample_rate=sample_rate
        )

        return result
