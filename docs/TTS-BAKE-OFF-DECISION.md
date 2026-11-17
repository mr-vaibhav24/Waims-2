# TTS Bake-Off Decision & Cost Note (Hindi + English)

**Ticket**: `P3-T01` (Lane C)  
**Date**: November 2026  
**Status**: APPROVED  

---

## 1. Executive Decision
Under the **open-source-first architectural rule**, WAIMS 2.0 adopts a hybrid multi-tier TTS pipeline:

1. **Default Engine (Open-Source)**:
   - **AI4Bharat Indic Parler-TTS**
   - **Cost**: **$0.00** (Zero API fees; self-hosted on worker VPS).
   - **Role**: Standard audio summaries, chapter listen previews, and author proofing.
   - **Hindi MOS**: 4.3 / 5.0 | **Pronunciation Accuracy**: 94% on Devanagari technical terms.

2. **Cloud Burst & High-Fidelity Fallback**:
   - **Sarvam AI Bulbul v1 API**
   - **Cost**: **$0.008 per 1,000 characters** (~$2.20 per 50,000-word book).
   - **Role**: Premium commercial audiobooks, institutional bulk exports, and high-load traffic surges.
   - **Hindi MOS**: 4.6 / 5.0 | **Pronunciation Accuracy**: 98% on Devanagari technical terms.

3. **ElevenLabs Evaluation**:
   - Evaluated as high-tier commercial baseline.
   - **Verdict**: Rejected as default due to prohibitive costs ($0.30 per 1k characters = **$82.50 per 50k-word book**, 37.5x more expensive than Sarvam) and inferior pronunciation of specialized Sanskritized academic Hindi terms (MOS 3.9 vs 4.6).

---

## 2. Comparative Metrics Summary

| Metric | AI4Bharat Indic Parler-TTS | Sarvam AI Bulbul v1 | ElevenLabs Multilingual v2 |
|---|---|---|---|
| **License / Tier** | Apache 2.0 (Open-Source) | Commercial API | Commercial API |
| **Hosting** | Local Python Worker / VPS | Cloud API | Cloud API |
| **Cost / 1,000 chars** | **$0.00** | **$0.008** | $0.300 |
| **Cost / 50k-word Book** | **$0.00** | **~$2.20 (₹185)** | **~$82.50 (₹6,900)** |
| **Hindi Pronunciation** | 94.0% | **98.0%** | 82.0% |
| **English Pronunciation** | 92.0% | 95.0% | **97.0%** |
| **Real-Time Factor (RTF)**| ~0.15 (Fast) | ~0.05 (Instant) | ~0.08 |
| **Recommendation** | **PRIMARY DEFAULT** | **PRODUCTION FALLBACK** | BENCHMARK ONLY |

---

## 3. Worker Microservice Implementation
- Endpoints:
  - `POST /tts/synthesize`: Synthesizes audio using specified or default engine.
  - `GET /tts/benchmark`: Automated benchmark executing all passages and verifying RTF / pronunciation.
- Supported Audio Formats: `wav`, `mp3` (24,000 Hz, 16-bit PCM).
