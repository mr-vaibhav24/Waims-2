import datetime
from typing import Dict, List
from src.ai.models import UsageRecord

# Estimated cost per 1k tokens in USD
COST_TABLE = {
    "ollama": 0.0,       # Self-hosted open source models have 0 direct API cost
    "vllm": 0.0,
    "freellmapi": 0.0,   # Zero-cost free tier inference gateway (FreeLLMAPI)
    "omniroute": 0.0,    # Zero-cost resilient router (OmniRoute)
    "gemini": 0.00025,   # Gemini 1.5/2.0 Flash
    "claude": 0.003,     # Claude 3.5 Sonnet
    "openai": 0.0025,    # GPT-4o mini
    "mock": 0.0
}


class UsageTracker:
    def __init__(self):
        self.records: List[UsageRecord] = []
        self.user_daily_counts: Dict[str, Dict[str, int]] = {}

    def calculate_cost(self, provider: str, prompt_tokens: int, completion_tokens: int) -> float:
        rate = COST_TABLE.get(provider.lower(), 0.001)
        total_tokens = prompt_tokens + completion_tokens
        return round((total_tokens / 1000.0) * rate, 6)

    def record_usage(
        self,
        user_id: str,
        prompt_id: str,
        provider: str,
        model: str,
        prompt_tokens: int,
        completion_tokens: int
    ) -> UsageRecord:
        cost = self.calculate_cost(provider, prompt_tokens, completion_tokens)
        now_str = datetime.datetime.now(datetime.timezone.utc).isoformat()
        today = now_str[:10]

        record = UsageRecord(
            user_id=user_id,
            prompt_id=prompt_id,
            provider=provider,
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            cost_usd=cost,
            timestamp=now_str
        )
        self.records.append(record)

        if user_id not in self.user_daily_counts:
            self.user_daily_counts[user_id] = {}
        self.user_daily_counts[user_id][today] = self.user_daily_counts[user_id].get(today, 0) + 1

        return record

    def check_user_limit(self, user_id: str, daily_limit: int = 50) -> bool:
        today = datetime.datetime.now(datetime.timezone.utc).isoformat()[:10]
        count = self.user_daily_counts.get(user_id, {}).get(today, 0)
        return count < daily_limit
