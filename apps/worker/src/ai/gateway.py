import os
import time
from typing import Dict, Any, Optional
from src.ai.models import (
    AICompletionRequest,
    AICompletionResponse,
    AIProviderType
)
from src.ai.prompts import PromptManager
from src.ai.usage import UsageTracker
from src.ai.providers.ollama import OllamaProvider
from src.ai.providers.cloud import CloudProvider
from src.ai.providers.openai_compat import FreeLLMAPIProvider, OmniRouteProvider
from src.ai.providers.base import BaseLLMProvider


def allowed_providers() -> set:
    """Providers a caller may pick. Default: self-hosted and zero-cost gateways."""
    raw = os.getenv("AI_ALLOWED_PROVIDERS", "ollama,vllm,freellmapi,omniroute")
    return {p.strip().lower() for p in raw.split(",") if p.strip()}


class ProviderNotAllowed(ValueError):
    pass


class AIGateway:
    def __init__(self):
        self.usage_tracker = UsageTracker()
        self.providers: Dict[AIProviderType, BaseLLMProvider] = {
            AIProviderType.OLLAMA: OllamaProvider(model_name=os.getenv("AI_MODEL_OLLAMA", "llama3.1:8b")),
            AIProviderType.VLLM: OllamaProvider(model_name=os.getenv("AI_MODEL_VLLM", "mistral:7b")),
            AIProviderType.FREELLMAPI: FreeLLMAPIProvider(
                model_name=os.getenv("AI_MODEL_FREELLMAPI", "gemini-2.0-flash"),
                base_url=os.getenv("FREELLMAPI_BASE_URL", "http://localhost:3001/v1"),
            ),
            AIProviderType.OMNIROUTE: OmniRouteProvider(
                model_name=os.getenv("AI_MODEL_OMNIROUTE", "llama-3.3-70b-versatile"),
                base_url=os.getenv("OMNIROUTE_BASE_URL", "http://localhost:8000/v1"),
            ),
            AIProviderType.GEMINI: CloudProvider("gemini", os.getenv("AI_MODEL_GEMINI", "gemini-2.5-flash")),
            AIProviderType.CLAUDE: CloudProvider("claude", os.getenv("AI_MODEL_CLAUDE", "claude-sonnet-5-5")),
            AIProviderType.OPENAI: CloudProvider("openai", os.getenv("AI_MODEL_OPENAI", "gpt-4o-mini"))
        }
        self.default_provider = AIProviderType.OLLAMA

    async def execute(self, req: AICompletionRequest) -> AICompletionResponse:
        # 1. Check user rate limit
        if not self.usage_tracker.check_user_limit(req.user_id):
            raise ValueError("Daily AI generation limit reached")

        # 2. Render prompt and check injection guard
        system_prompt, user_prompt = PromptManager.render(req.prompt_id, req.variables)

        # 3. Select provider
        provider_type = req.provider_override or self.default_provider
        if provider_type.value not in allowed_providers() or provider_type not in self.providers:
            raise ProviderNotAllowed(f"Provider '{provider_type.value}' is not enabled")
        provider = self.providers[provider_type]

        # 4. Measure execution latency
        start_time = time.time()
        output_text, prompt_tokens, completion_tokens = await provider.generate(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=req.max_tokens,
            temperature=req.temperature
        )
        latency_ms = round((time.time() - start_time) * 1000, 2)

        # 5. Record usage and telemetry
        record = self.usage_tracker.record_usage(
            user_id=req.user_id,
            prompt_id=req.prompt_id,
            provider=provider_type.value,
            model=provider.model_name,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens
        )

        return AICompletionResponse(
            provider=provider_type,
            model=provider.model_name,
            output_text=output_text,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
            estimated_cost_usd=record.cost_usd,
            latency_ms=latency_ms
        )
