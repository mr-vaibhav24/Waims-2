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
from src.ai.providers.base import BaseLLMProvider


class AIGateway:
    def __init__(self):
        self.usage_tracker = UsageTracker()
        self.providers: Dict[AIProviderType, BaseLLMProvider] = {
            AIProviderType.OLLAMA: OllamaProvider(model_name="llama3.3:8b"),
            AIProviderType.VLLM: OllamaProvider(model_name="mistral:7b"),
            AIProviderType.GEMINI: CloudProvider(provider_name="gemini", model_name="gemini-2.0-flash"),
            AIProviderType.CLAUDE: CloudProvider(provider_name="claude", model_name="claude-3-5-sonnet-20241022"),
            AIProviderType.OPENAI: CloudProvider(provider_name="openai", model_name="gpt-4o-mini")
        }
        self.default_provider = AIProviderType.OLLAMA

    async def execute(self, req: AICompletionRequest) -> AICompletionResponse:
        # 1. Check user rate limit
        if not self.usage_tracker.check_user_limit(req.user_id):
            raise ValueError(f"Daily AI generation limit reached for user {req.user_id}")

        # 2. Render prompt and check injection guard
        system_prompt, user_prompt = PromptManager.render(req.prompt_id, req.variables)

        # 3. Select provider
        provider_type = req.provider_override or self.default_provider
        provider = self.providers.get(provider_type, self.providers[self.default_provider])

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
