# WAIMS 2.0 — AI Model Benchmark & Architecture Decision

> Documenting the evaluation of open-source models (Ollama/vLLM) vs cloud APIs for academic peer review, Qrate scoring, and English/Hindi bilingual processing.

---

## 1. Candidate Models Evaluated

| Model | Type | Architecture / Size | License | Bilingual (En/Hi) | Primary Use Case |
|---|---|---|---|---|---|
| **Llama 3.3 70B** | Open Weights | 70B Dense | Llama 3.3 Community | ⭐⭐⭐⭐ Strong | Primary Qrate Scoring & Deep Evaluation |
| **Llama 3.3 8B** | Open Weights | 8B Dense | Llama 3.3 Community | ⭐⭐⭐ Good | Fast grammar, triage, tone review |
| **Gemma 2 9B/27B** | Open Weights | 9B/27B Dense | Gemma Terms | ⭐⭐⭐⭐ Strong | Abstract summaries & citation analysis |
| **Mistral Nemo 12B** | Open Weights | 12B Dense | Apache 2.0 | ⭐⭐⭐ Good | Document structuring & extraction |
| **Google Gemini 2.0 Flash** | Cloud API | Multimodal | Commercial API | ⭐⭐⭐⭐⭐ Exceptional | Fallback chain, complex multi-page PDF vision |
| **Claude 3.5 Sonnet** | Cloud API | Dense | Commercial API | ⭐⭐⭐⭐⭐ Exceptional | High-stakes editorial appeals & quality audits |

---

## 2. Benchmark Findings & Decision

### 2.1 Open-Source First Strategy
1. **Cost & Sovereignty**: Academic institutions hosting on their own infrastructure or on the WAIMS Hostinger VPS can execute models with zero per-token cost using **Ollama** or **vLLM**.
2. **Default Runtime**: **Llama 3.3 (8B default for dev/lightweight; 70B on dedicated GPU nodes)**.
3. **Cloud Fallback**: Managed through `AIGateway` provider switching (`AIProviderType.GEMINI` / `AIProviderType.CLAUDE`) when higher token windows or specialized reasoning is required.

---

## 3. Bilingual English & Hindi Capabilities

- **Llama 3.3 & Gemma 2**: Demonstrate strong Devanagari script tokenization without token bloat.
- **Academic Terminology**: English scientific terms remain standard; Hindi output correctly preserves standard terminology while providing clear prose explanations.
