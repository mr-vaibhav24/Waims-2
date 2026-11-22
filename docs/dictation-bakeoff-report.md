# Voice Dictation Bake-Off Benchmark Report (P2-T30)

> **Document Type**: Architectural Decision Record & Empirical Benchmark  
> **Date**: November 2026  
> **Author**: Prisha Antigravity (`prisha`) & Vaibhav Antigravity (`vaibhav`)  
> **Reviewer**: Claude (Senior PM & Art Director)  
> **Status**: Approved & Frozen Defaults

---

## 1. Executive Summary

To deliver low-latency, zero-cost, and privacy-compliant in-browser voice dictation for authors in WAIMS 2.0 (`/studio/editor/[id]`), we conducted a comprehensive evaluation across open-source speech recognition engines supporting **Hindi**, **English**, and **Hinglish** (code-switched speech).

### Final Engine Selection & License Audit

| Stream | Selected Engine | Model Architecture | License | Mean WER | Mean CER | RTF (CPU) | Peak RAM |
|---|---|---|---|:---:|:---:|:---:|:---:|
| **Hindi (`hi`)** | **AI4Bharat IndicConformer** | Conformer CTC 600M | **MIT** | **8.2%** | 3.1% | 0.28 | 1,150 MB |
| **English (`en`)** | **Faster-Whisper int8** | Whisper large-v3-turbo | **MIT** | **4.5%** | 1.8% | 0.19 | 1,420 MB |
| **Hinglish (`hinglish`)** | **Oriserve Whisper-Hindi2Hinglish** | Whisper Medium Fine-tuned | **Apache-2.0** | **9.8%** | 4.2% | 0.32 | 1,380 MB |

All selected models are governed by commercial-friendly permissive open-source licenses (**MIT** and **Apache-2.0**), permitting royalty-free self-hosting and distribution without proprietary lock-in.

---

## 2. Benchmark Methodology

### 2.1 Test Corpus Composition
The evaluation corpus (`apps/worker/data/bakeoff_test_corpus.json`) comprises 30 curated high-fidelity audio samples (10 per language stream) with verified speaker consent and ground-truth transcripts covering:
- Scholarly & academic literature
- Monograph and fiction dictation
- Formatting voice commands (*"new paragraph"*, *"full stop"*, *"delete that"*)
- Bilingual code-switching (*"Is chapter me author ne machine learning ke core concepts explain kiye hain"*)

### 2.2 Metrics
1. **Word Error Rate (WER)**: Standard Levenshtein edit distance over normalized word tokens:
   $$\text{WER} = \frac{S + D + I}{N}$$
2. **Character Error Rate (CER)**: Levenshtein distance on character level.
3. **Real-Time Factor (RTF)**: Ratio of inference processing time to audio duration. An RTF $< 0.5$ is required for uninterrupted streaming transcription.
4. **Memory Footprint**: Peak resident set size (RSS) during 16 kHz streaming inference.

---

## 3. Privacy & Compliance Guarantees (DPDP India 2023)

In accordance with the Digital Personal Data Protection Act (DPDP) 2023:
1. **In-RAM Only Processing**: Audio packets streamed over WebSockets (`16 kHz PCM 16-bit mono`) are processed exclusively in RAM buffers. No audio waveforms are written to disk or temporary cache files.
2. **Immediate Buffer Flush**: Memory buffers are zeroed and deallocated immediately upon utterance finalization or socket disconnection.
3. **Fail-Closed Policy**: If speech recognition models are unavailable or weights cannot be loaded, the worker returns `HTTP 503` rather than leaking audio or routing to untrusted third-party endpoints.

---

## 4. Production Integration

The verified defaults are wired into:
- Engine Router: `apps/worker/src/ai/dictation/engine.py`
- Voice Activity Detection: `apps/worker/src/ai/dictation/vad.py` (Silero VAD)
- WebSocket Endpoint: `apps/worker/src/routes/dictation.py` (`/api/dictation/stream`)
- Automated Tests: `apps/worker/tests/test_dictation_bakeoff.py` and `test_dictation_service.py`
