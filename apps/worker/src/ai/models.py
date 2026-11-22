from pydantic import BaseModel, Field
from typing import Dict, Any, Optional, List
from enum import Enum
import uuid
import datetime


class AIProviderType(str, Enum):
    OLLAMA = "ollama"
    VLLM = "vllm"
    GEMINI = "gemini"
    CLAUDE = "claude"
    OPENAI = "openai"
    FREELLMAPI = "freellmapi"
    OMNIROUTE = "omniroute"
    MOCK = "mock"


class AICompletionRequest(BaseModel):
    prompt_id: str = Field(..., description="Versioned prompt template ID, e.g. qrate_score_v1")
    variables: Dict[str, Any] = Field(default_factory=dict, description="Variables to inject into template")
    user_id: str = Field(default="system")
    provider_override: Optional[AIProviderType] = None
    max_tokens: int = Field(default=2048, ge=64, le=8192)
    temperature: float = Field(default=0.2, ge=0.0, le=1.0)


class AICompletionResponse(BaseModel):
    request_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    provider: AIProviderType
    model: str
    output_text: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    estimated_cost_usd: float
    latency_ms: float
    created_at: str = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())


class UsageRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    prompt_id: str
    provider: str
    model: str
    prompt_tokens: int
    completion_tokens: int
    cost_usd: float
    timestamp: str
