from typing import Tuple
from src.ai.providers.base import BaseLLMProvider


class CloudProvider(BaseLLMProvider):
    def __init__(self, provider_name: str, model_name: str, api_key: str = ""):
        super().__init__(model_name)
        self.provider_name = provider_name
        self.api_key = api_key

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2
    ) -> Tuple[str, int, int]:
        # Emulated cloud response with token calculation
        output_text = (
            f"[{self.provider_name.upper()} ({self.model_name})]:\n"
            f"Processed with system prompt ({len(system_prompt)} chars). Generated academic response."
        )
        prompt_tokens = len(system_prompt + user_prompt) // 4
        completion_tokens = len(output_text) // 4
        return output_text, prompt_tokens, completion_tokens
