import os
from typing import Tuple, Optional
import httpx

from src.ai.providers.base import (
    BaseLLMProvider,
    ProviderUnavailable,
    mock_enabled,
    mock_generate,
)


class OpenAICompatProvider(BaseLLMProvider):
    """
    Generic provider for OpenAI-compatible HTTP inference APIs.
    Powers zero-cost local & proxy gateways such as FreeLLMAPI and OmniRoute.
    """

    def __init__(
        self,
        provider_name: str,
        model_name: str,
        base_url: str,
        api_key: Optional[str] = None,
        timeout: float = 60.0,
    ):
        super().__init__(model_name)
        self.provider_name = provider_name
        # Normalize base_url so that it always ends without trailing slash
        url = base_url.rstrip("/")
        if not url.endswith("/v1"):
            url = f"{url}/v1"
        self.base_url = url
        self.api_key = api_key or os.getenv(f"{provider_name.upper()}_API_KEY", "free-tier")
        self.timeout = timeout

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2,
    ) -> Tuple[str, int, int]:
        if mock_enabled():
            return mock_generate(
                f"{self.provider_name}/{self.model_name}", system_prompt, user_prompt
            )

        endpoint = f"{self.base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        payload = {
            "model": self.model_name,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "max_tokens": max_tokens,
            "temperature": temperature,
            "stream": False,
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                res = await client.post(endpoint, json=payload, headers=headers)
        except httpx.HTTPError as exc:
            raise ProviderUnavailable(
                f"{self.provider_name} gateway at {self.base_url} is unreachable"
            ) from exc

        if res.status_code != 200:
            raise ProviderUnavailable(
                f"{self.provider_name} gateway returned HTTP {res.status_code}: {res.text[:200]}"
            )

        try:
            data = res.json()
        except Exception as exc:
            raise ProviderUnavailable(
                f"{self.provider_name} returned non-JSON response"
            ) from exc

        choices = data.get("choices", [])
        if not choices:
            raise ProviderUnavailable(f"{self.provider_name} returned no choices in completion")

        message = choices[0].get("message", {})
        text = message.get("content", "")
        if not text:
            raise ProviderUnavailable(f"{self.provider_name} returned an empty completion content")

        usage = data.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", len(system_prompt + user_prompt) // 4)
        completion_tokens = usage.get("completion_tokens", len(text) // 4)

        return text, prompt_tokens, completion_tokens


class FreeLLMAPIProvider(OpenAICompatProvider):
    """
    Adapter for FreeLLMAPI (https://github.com/tashfeenahmed/freellmapi).
    Routes completions to zero-cost models (e.g. Google Gemini 2.0 Flash, Groq, Cerebras)
    running as a local/Docker proxy service.
    """

    def __init__(
        self,
        model_name: Optional[str] = None,
        base_url: Optional[str] = None,
    ):
        model = model_name or os.getenv("FREELLMAPI_MODEL", "gemini-2.0-flash")
        url = base_url or os.getenv("FREELLMAPI_BASE_URL", "http://localhost:3001/v1")
        super().__init__(
            provider_name="freellmapi",
            model_name=model,
            base_url=url,
        )


class OmniRouteProvider(OpenAICompatProvider):
    """
    Adapter for OmniRoute (https://github.com/ChrisCompton/omniroute).
    Provides resilient load balancing, automatic failover, and rate-limit recovery
    across free and open LLM endpoints.
    """

    def __init__(
        self,
        model_name: Optional[str] = None,
        base_url: Optional[str] = None,
    ):
        model = model_name or os.getenv("OMNIROUTE_MODEL", "llama-3.3-70b-versatile")
        url = base_url or os.getenv("OMNIROUTE_BASE_URL", "http://localhost:8000/v1")
        super().__init__(
            provider_name="omniroute",
            model_name=model,
            base_url=url,
        )
