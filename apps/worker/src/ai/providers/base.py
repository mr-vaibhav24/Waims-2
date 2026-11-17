import os
from abc import ABC, abstractmethod
from typing import Tuple


class ProviderUnavailable(RuntimeError):
    """Raised when a model provider cannot answer. Callers must fail, never invent output."""


def mock_enabled() -> bool:
    """Deterministic mock output is allowed ONLY when AI_MOCK=1 (tests / offline dev)."""
    return os.getenv("AI_MOCK", "0") == "1"


class BaseLLMProvider(ABC):
    def __init__(self, model_name: str):
        self.model_name = model_name

    @abstractmethod
    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2
    ) -> Tuple[str, int, int]:
        """
        Executes generation.
        Returns: (output_text, prompt_tokens, completion_tokens)
        Raises: ProviderUnavailable
        """


def mock_generate(label: str, system_prompt: str, user_prompt: str) -> Tuple[str, int, int]:
    """Clearly labelled test output. Contains no scores, so it can never pass as a real assessment."""
    text = f"[MOCK {label}] Test response. Not a real model output."
    return text, len(system_prompt + user_prompt) // 4, len(text) // 4
