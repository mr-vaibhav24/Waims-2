import os

# Tests never call real models: providers return clearly labelled mock output.
os.environ.setdefault("AI_MOCK", "1")
os.environ.setdefault("AI_ALLOWED_PROVIDERS", "ollama,vllm,freellmapi,omniroute,gemini,claude,openai")
