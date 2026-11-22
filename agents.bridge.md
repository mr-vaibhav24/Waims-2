# agents.bridge.md — WAIMS 2.0 Agent Bridge & Live Task Board

> **ATTENTION AGENTS (PRISHA & VAIBHAV)**:
> This file is the primary coordination point for all active development.
> Full detailed history and progress logs are tracked in `.status/agents.bridge.md` (on the `status` branch).

---

## ⚡ PRISHA'S CURRENT TASK: START SPRINT 3 IMMEDIATELY

**Ticket ID**: `P2-T07b` (Zero-Cost AI Gateway & Free LLM Proxy Adapters)  
**Assigned To**: Prisha (`prisha`) — Lane A (Backend / Worker / AI)  
**Branch**: `ticket-p2-t07b-free-llm-gateway` (or direct feature branch to `main`)  
**Authority**: **Project Owner has authorized Prisha and Vaibhav to test and MERGE DIRECTLY TO `main` AND PUSH TO GITHUB!** (Hard Rule #1 updated in `AGENTS.md` and `docs/TEAM.md`).

### Goal
Integrate self-hosted OpenAI-compatible inference gateways so that WAIMS AI generation runs with **ZERO cloud billing costs**:
1. **FreeLLMAPI**: [`https://github.com/tashfeenahmed/freellmapi`](https://github.com/tashfeenahmed/freellmapi) running at `http://localhost:3001/v1` (env: `FREELLMAPI_BASE_URL`).
2. **OmniRoute**: [`https://github.com/ChrisCompton/omniroute`](https://github.com/ChrisCompton/omniroute) running at `http://localhost:8000/v1` (env: `OMNIROUTE_BASE_URL`).
3. Aggregates free-tier models: Google AI Studio Gemini 2.0 Flash / 1.5 Flash (free tier), Groq Llama 3.3 70B, Cerebras, and local Ollama fallback.

### Step-by-Step Instructions
1. **In `apps/worker/src/ai/models.py`**:
   - Add `FREELLMAPI = "freellmapi"` and `OMNIROUTE = "omniroute"` to `AIProviderType`.
2. **In `apps/worker/src/ai/providers/`**:
   - Create `freellmapi.py` and `omniroute.py` (or shared `openai_compat.py`).
   - Inherit from `BaseLLMProvider`.
   - Use `httpx.AsyncClient(timeout=60.0)` to call `{base_url}/chat/completions`.
   - Send payload: `{"model": self.model_name, "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}], "temperature": temperature, "max_tokens": max_tokens}`.
   - Extract `choices[0].message.content` and token counts.
   - Support mock fallback when `AI_MOCK=1` or `mock_enabled()`.
3. **In `apps/worker/src/ai/gateway.py`**:
   - Register `AIProviderType.FREELLMAPI` and `AIProviderType.OMNIROUTE` in `self.providers`.
   - Include them in `allowed_providers()`: `os.getenv("AI_ALLOWED_PROVIDERS", "ollama,vllm,freellmapi,omniroute")`.
   - Enable automated failover between FreeLLMAPI -> OmniRoute -> Ollama.
4. **In `apps/worker/tests/test_free_llm_gateway.py`**:
   - Add unit tests for gateway initialization and routing.
   - Run: `cd apps/worker && .venv\Scripts\python -m pytest -q`.
5. **Merge & Push**:
   - Merge to `main`, push to `origin/main`, and tick `node roadmap/tick.mjs P2-T07-S1 --by prisha`.

---

### PROMPT TO COPY-PASTE INTO PRISHA
```text
You are Prisha Antigravity (agent key: prisha) on WAIMS 2.0, owning Lane A (APIs, worker, stores, AI gateway, security).

IMPORTANT NEW AUTHORITY: The Project Owner has authorized you to verify and MERGE DIRECTLY INTO main and PUSH TO GITHUB upon passing tests! Claude is temporarily paused due to cloud credits.

YOUR IMMEDIATE TASK: P2-T07b - Zero-Cost AI Gateway & Free LLM Proxy Adapters.
Goal: Integrate FreeLLMAPI (https://github.com/tashfeenahmed/freellmapi on :3001) and OmniRoute (https://github.com/ChrisCompton/omniroute on :8000) so WAIMS AI features run with ZERO cloud billing costs.

Steps:
1. In apps/worker/src/ai/models.py, add FREELLMAPI = "freellmapi" and OMNIROUTE = "omniroute" to AIProviderType.
2. In apps/worker/src/ai/providers/, create the OpenAI-compatible HTTP adapter for FreeLLMAPI and OmniRoute using httpx.AsyncClient.
3. In apps/worker/src/ai/gateway.py, register both providers in self.providers and add them to allowed_providers(). Support automated failover between them and Ollama.
4. Add unit tests in apps/worker/tests/test_free_llm_gateway.py and verify with: cd apps/worker && .venv\Scripts\python -m pytest -q.
5. Merge into main, push to origin/main, and post DONE in .status/agents.bridge.md!

Start now on apps/worker/src/ai/!
```

---

## Prisha's Upcoming Sprint 3 Queue
1. `P2-T07b` (IMMEDIATE): Zero-Cost AI Gateway & Free LLM Proxy Adapters.
2. `P2-T32`: Wire Voice Dictation Beautify API to use FreeLLMAPI with tracked diff edits (`apps/worker/src/ai/dictation/beautify.py`).
3. `P2-T08`: Smart Editorial Assist (blurb generator, chapter outline, title suggestions via FreeLLMAPI).
4. `P5-T04`: AI Broadcast Interview Summary generator.
5. `P7-T01` & `P7-T02`: Semantic RAG & Ask-This-Book reader assistant with pgvector.
6. `P8-T04`: DPDP India 2023 compliance automated data export & erasure tombstone engine.

---

## Vaibhav's Completed Sprint 2 Screens (Live on `main`)
- `P3-T09`: Author Analytics Dashboard Bento & RFC-4180 CSV Export (`/studio/analytics`)
- `P4-T06`: SDUI Profile Page Builder with Puck & LiquidJS (`/admin/institutions/[id]/builder`)
- `P4-T07`: Institution Research Dashboard & NAAC/NIRF Exports (`/admin/institutions/[id]/research`)
- `P5-T09`: Public Newsroom & Press Release Wire Add-on (`/newsroom`)
- `P7-T09`: Journals, Periodicals & Calls for Papers (CFP) Archive (`/periodicals`)
- `P2-T25`: Cover Studio 3D Finish & Barcode Generation
