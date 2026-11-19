# Voice dictation for writing books (Hindi + English + Hinglish)

Owner decision (2026-11-19): pause the pen / handwriting strip (accuracy too low; Hindi handwriting measured 0/5). Replace it with **voice dictation**: the author speaks, the text appears in the editor in the right language and format, and the AI assistant can then **beautify** it. Inspired by Wispr Flow / FreeFlow, but **open source and self-hosted**: the author's voice never goes to a third-party cloud.

## 1. What we learned (research, 2026-11-19)

| Option | Hindi | Hinglish (mixed) | Streaming | Licence | Verdict |
|---|---|---|---|---|---|
| **AI4Bharat IndicConformer 600M** (multilingual, 22 Indian languages) | ✅ strong (third-party reports ~9–13% WER on Kathbath/FLEURS/Vistaar) | partial | yes (Conformer / sherpa-onnx) | **MIT** (model card + GitHub) | **Primary for Hindi** and future Indian languages |
| **Whisper large-v3 / large-v3-turbo** via faster-whisper (CTranslate2) | ok (base large-v3 is weak on conversational Hindi) | ✅ with fine-tunes | chunked (local-agreement) | **MIT** (model + faster-whisper) | **Primary for English + language detection** |
| **Oriserve Whisper-Hindi2Hinglish-Prime** (large-v3 fine-tune, ~550 h Indian-accented Hindi) | ✅ | ✅ | chunked | **Apache-2.0** | **Candidate for Hinglish** |
| Trelis Tara / whisper-hinglish (large-v3 fine-tunes) | ✅ (8.37 WER CS-FLEURS; 14.41 CoSHE-500) | ✅ mixed-code mode | chunked | **to confirm** | Bench only until licence confirmed |
| **NVIDIA Nemotron 3.5 ASR Streaming 0.6B** (40 locales incl. hi-IN, code-switching) | ✅ | ✅ | ✅ cache-aware live | **conflicting**: OpenMDW-1.1 vs NVIDIA Open Model License | Bench; use only after licence check |
| NVIDIA Parakeet / Canary | ❌ (English only / 4 languages) | ❌ | ✅ | CC-BY-4.0 | English-only fallback at most |
| Microsoft MAI-Transcribe 1 / 1.5 | ✅ | ? | cloud | **proprietary, paid Azure API** | ❌ not open source |
| FreeFlow (owner's link) | via Groq cloud Whisper + cloud LLM cleanup | — | — | app MIT, engines cloud | ❌ engines; ✅ the product pattern |
| Browser Web Speech API | ✅ | ✅ | ✅ | sends audio to Google/Apple | ❌ privacy (DPDP) |

WER figures above are self-reported on different test sets, so they are **not directly comparable**. That is why step 1 is our own bake-off.

Sources: AI4Bharat IndicConformer (huggingface.co/ai4bharat/indic-conformer-600m-multilingual, github.com/AI4Bharat/IndicConformerASR) · Oriserve Hindi2Hinglish (oriserve.com blog) · Trelis Tara (huggingface.co/Trelis/tara) · NVIDIA Nemotron 3.5 ASR (build.nvidia.com model card; licence conflict noted across sources) · FreeFlow README (github.com/zachlatta/freeflow) · Microsoft MAI-Transcribe (ai.azure.com catalogue).

## 2. Architecture (all open source, self-hosted on the worker)

```
Browser (editor)                     Worker (FastAPI, GPU/CPU)                     Web app
 mic → AudioWorklet 16 kHz PCM ──WS──▶ Silero VAD (MIT) → language ID ─┐
                                        ├─ hi / mixed → IndicConformer or Hinglish-Whisper
                                        └─ en         → Whisper large-v3-turbo (faster-whisper)
 ◀── partial text (grey) + final text ── streaming decoder (local agreement)
 voice commands parser (EN + HI): "new paragraph / नया पैराग्राफ", "full stop / पूर्ण विराम", "comma", "question mark",
                                   "heading", "delete that / हटाओ", "undo", "stop dictation"
 "Beautify" ──────────────────────────────────────────────────────────────▶ local open LLM (Ollama, R7) →
                                                                            suggestions in tracked-edit format → author accepts / rejects
```

- **Language:** detect per utterance (Whisper LID + script check); the author can pin हिन्दी / English / Auto. Hindi output in Devanagari; English words inside Hindi stay as spoken (Hinglish).
- **Speed target:** first words on screen < 1 s after speaking; final text < 2 s after a pause (bake-off measures this).
- **Accuracy target:** WER ≤ 12% Hindi, ≤ 8% English, ≤ 15% Hinglish on **our** 300-utterance set (author-style dictation, Indian accents, quiet + noisy room).
- **Privacy:** audio is streamed, processed in RAM, never stored; explicit mic consent; nothing leaves WAIMS servers (DPDP).
- **Fallback:** if the worker is offline the mic button says so; no cloud fallback.
- **Beautify:** removes fillers ("um", "मतलब", repetitions), fixes punctuation/grammar, keeps the author's voice and language, never adds facts; shown as **tracked changes** (reuse P2-T23 UI) so the author stays in control.

## 3. Tickets (added to the roadmap, Phase 2)

| Ticket | Lane | What |
|---|---|---|
| **P2-T30** | A (Antigravity) | Bake-off: IndicConformer vs Whisper-turbo vs Hinglish fine-tunes vs Nemotron on our 300-utterance set; WER + latency + licence table; pick defaults per language |
| **P2-T31** | A | Streaming dictation service: VAD, language ID, engine router, partial/final text over WebSocket, voice-command parser (EN + HI), fail-closed, RAM-only audio |
| **P2-T31b** | B (Claude) | Dictation UI in the editor: mic button with levels, live grey → ink text, language chip, command hints, keyboard shortcut, consent, offline state |
| **P2-T32** | A | Beautify API: local open LLM via the AI gateway; returns suggestions in the edit-log format; Hindi + English prompts; refuses to add facts |
| **P2-T32b** | B (Claude) | Beautify UI: "Beautify this chapter / selection", tracked-change review, accept all / one by one |

The pen strip stays in the code behind a feature flag (`NEXT_PUBLIC_FEATURE_PEN=on`) and is hidden by default.

## 4. MCP (owner note, 2026-11-20) — for reference

MCP connects **AI agents** to tools; the author's in-browser dictation goes through our own worker, not MCP. MCP is still useful in two places:
1. **Expose dictation as MCP tools.** Our WAIMS MCP server (P7-T06) can offer `transcribe_audio`, `beautify_text` and `voice_command` tools backed by the P2-T31/P2-T32 services, so AI assistants (and future integrations) reuse the same engines. Same auth, rate limits and fail-closed rules.
2. **Open-source speech MCP servers** (e.g. Whisper-based ones) may be used by our *development* agents for testing. Rules from the MCP policy apply: open source, pinned version, official or reviewed source, no secrets in config, never in the production path without Claude's review.
D1 (bake-off) should note any open-source speech MCP server worth reusing, with its licence.
