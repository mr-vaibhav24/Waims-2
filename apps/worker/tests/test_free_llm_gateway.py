import asyncio
import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.providers.openai_compat import (
    OpenAICompatProvider,
    FreeLLMAPIProvider,
    OmniRouteProvider,
)
from src.ai.providers.base import ProviderUnavailable
import os

client = TestClient(app)


def test_free_llm_provider_initialization():
    provider = FreeLLMAPIProvider(
        model_name="gemini-2.0-flash",
        base_url="http://localhost:3001",
    )
    assert provider.provider_name == "freellmapi"
    assert provider.model_name == "gemini-2.0-flash"
    assert provider.base_url == "http://localhost:3001/v1"


def test_omniroute_provider_initialization():
    provider = OmniRouteProvider(
        model_name="llama-3.3-70b-versatile",
        base_url="http://localhost:8000/v1/",
    )
    assert provider.provider_name == "omniroute"
    assert provider.model_name == "llama-3.3-70b-versatile"
    assert provider.base_url == "http://localhost:8000/v1"


def test_free_llm_provider_mock_generate(monkeypatch):
    monkeypatch.setenv("AI_MOCK", "1")
    provider = FreeLLMAPIProvider()
    text, prompt_tokens, completion_tokens = asyncio.run(
        provider.generate(
            system_prompt="You are an editor.",
            user_prompt="Clean this sentence.",
        )
    )
    assert "[MOCK freellmapi/gemini-2.0-flash]" in text
    assert prompt_tokens > 0
    assert completion_tokens > 0


def test_omniroute_provider_mock_generate(monkeypatch):
    monkeypatch.setenv("AI_MOCK", "1")
    provider = OmniRouteProvider()
    text, prompt_tokens, completion_tokens = asyncio.run(
        provider.generate(
            system_prompt="You are an academic summarizer.",
            user_prompt="Summarize research paper.",
        )
    )
    assert "[MOCK omniroute/llama-3.3-70b-versatile]" in text
    assert prompt_tokens > 0
    assert completion_tokens > 0


def test_providers_endpoint_lists_free_llm_gateways():
    res = client.get("/ai/providers")
    assert res.status_code == 200
    data = res.json()
    assert "freellmapi" in data["available"]
    assert "omniroute" in data["available"]
    assert "ollama" in data["available"]


def test_generate_via_freellmapi_override(monkeypatch):
    monkeypatch.setenv("AI_MOCK", "1")
    res = client.post(
        "/ai/generate",
        json={
            "prompt_id": "ai_writing_assist_v1",
            "variables": {
                "action": "Fix grammar and punctuation",
                "text": "The results shows that water purity increased by 20 percent.",
            },
            "provider_override": "freellmapi",
            "user_id": "author-free-tier",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] == "freellmapi"
    assert "output_text" in data
    assert data["estimated_cost_usd"] == 0.0


def test_generate_via_omniroute_override(monkeypatch):
    monkeypatch.setenv("AI_MOCK", "1")
    res = client.post(
        "/ai/generate",
        json={
            "prompt_id": "dictation_beautify_v1",
            "variables": {
                "language": "Hindi",
                "text": "मतलब हमने जो एक्सपेरिमेंट किया था वो सक्सेसफुल रहा",
            },
            "provider_override": "omniroute",
            "user_id": "author-free-tier-2",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] == "omniroute"
    assert "output_text" in data
    assert data["estimated_cost_usd"] == 0.0


def test_unreachable_free_gateway_fails_closed_without_fake_facts(monkeypatch):
    """Fail closed rule: when offline and AI_MOCK=0, raise 503 instead of fabricating text."""
    monkeypatch.setenv("AI_MOCK", "0")
    import src.ai.gateway as g

    gw = g.AIGateway()
    gw.providers[g.AIProviderType.FREELLMAPI].base_url = "http://127.0.0.1:9999/v1"
    monkeypatch.setattr("src.routes.ai.gateway", gw)

    res = client.post(
        "/ai/generate",
        json={
            "prompt_id": "qrate_score_v1",
            "variables": {"manuscript": "Test manuscript text."},
            "provider_override": "freellmapi",
            "user_id": "u-fail-closed",
        },
    )
    assert res.status_code == 503
    assert "AI service is temporarily unavailable" in res.json()["detail"]
