import os
from typing import Tuple

import httpx

from src.ai.providers.base import BaseLLMProvider, ProviderUnavailable, mock_enabled, mock_generate


class OllamaProvider(BaseLLMProvider):
    """Self-hosted open models via Ollama (QC fix: no silent fake output when offline)."""

    def __init__(self, model_name: str = "llama3.1:8b", endpoint: str | None = None):
        super().__init__(model_name)
        self.endpoint = endpoint or os.getenv("OLLAMA_URL", "http://localhost:11434")

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2
    ) -> Tuple[str, int, int]:
        if mock_enabled():
            return mock_generate(f"ollama/{self.model_name}", system_prompt, user_prompt)

        payload = {
            "model": self.model_name,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            "stream": False,
            "options": {"num_predict": max_tokens, "temperature": temperature}
        }
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                res = await client.post(f"{self.endpoint}/api/chat", json=payload)
        except httpx.HTTPError as exc:
            raise ProviderUnavailable("Local model service is not reachable") from exc
        if res.status_code != 200:
            raise ProviderUnavailable(f"Local model service returned HTTP {res.status_code}")

        data = res.json()
        text = data.get("message", {}).get("content", "")
        if not text:
            raise ProviderUnavailable("Local model returned an empty response")
        prompt_tokens = data.get("prompt_eval_count", len(system_prompt + user_prompt) // 4)
        completion_tokens = data.get("eval_count", len(text) // 4)
        return text, prompt_tokens, completion_tokens
