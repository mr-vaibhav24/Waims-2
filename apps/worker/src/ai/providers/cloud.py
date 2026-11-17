import os
from typing import Tuple

from src.ai.providers.base import BaseLLMProvider, ProviderUnavailable, mock_enabled, mock_generate


class CloudProvider(BaseLLMProvider):
    """Paid cloud models. Not wired yet (open-source first): a real client must be added in a
    ticket that states why, monthly cost and fallback. Until then it fails instead of faking."""

    def __init__(self, provider_name: str, model_name: str):
        super().__init__(model_name)
        self.provider_name = provider_name
        # Key is read from the environment only; never passed in requests or logged.
        self._has_key = bool(os.getenv(f"{provider_name.upper()}_API_KEY"))

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2
    ) -> Tuple[str, int, int]:
        if mock_enabled():
            return mock_generate(f"{self.provider_name}/{self.model_name}", system_prompt, user_prompt)
        raise ProviderUnavailable(f"Cloud provider '{self.provider_name}' is not configured")
