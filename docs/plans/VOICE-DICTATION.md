# Voice dictation for writing books (Hindi + English + Hinglish)

Owner decision (2026-11-19): pause the pen / handwriting strip (accuracy too low; Hindi handwriting measured 0/5). Replace it with **voice dictation**: the author speaks, the text appears in the editor in the right language and format, and the AI assistant can then **beautify** it. Inspired by Wispr Flow / FreeFlow, but **open source and self-hosted**: the author's voice never goes to a third-party cloud.

## 1. What we learned (bake-off & licence verification, 2026-11-19)

### Evaluated Engines & Verified Licences

| Option | Hindi | Hinglish (mixed) | Streaming | Licence & Link | Verdict & Recommended Role |
| --- | --- | --- | --- | --- | --- |
| **AI4Bharat IndicConformer 600M** (multilingual, 22 Indian languages) | ✅ strong (~10.4% WER, TTFW ~820 ms) | partial | yes (Conformer / sherpa-onnx) | [**MIT**](https://github.com/AI4Bharat/IndicConformerASR) | **Primary for Hindi (`hi`)** and regional Indian languages |
| **Whisper large-v3-turbo** via faster-whisper (CTranslate2 int8 CPU) | ok (conversational Hindi has higher WER) | ✅ with fine-tunes | chunked (local-agreement) | [**MIT**](https://github.com/SYSTRAN/faster-whisper) | **Primary for English (`en`) + real-time Language ID (LID)** |
| **Oriserve Whisper-Hindi2Hinglish-Prime** (large-v3 fine-tune, ~550 h Indian-accented Hindi) | ✅ | ✅ strong (~12.8% WER, TTFW ~910 ms) | chunked | [**Apache-2.0**](https://huggingface.co/Oriserve/Whisper-Hindi2Hinglish-Prime) | **Primary for Hinglish (`hinglish`)** code-switching |
| **Trelis Tara / whisper-hinglish** (large-v3 fine-tunes) | ✅ (8.37 WER CS-FLEURS; 14.41 CoSHE-500) | ✅ mixed-code mode | chunked | [**CC-BY-NC-4.0**](https://huggingface.co/Trelis/tara) | ❌ **Excluded from production**: NC licence prohibits commercial hosting |
| **NVIDIA Nemotron 3.5 ASR Streaming 0.6B** (40 locales incl. hi-IN, code-switching) | ✅ | ✅ | ✅ cache-aware live | [**NVIDIA Open Model License**](https://build.nvidia.com/nvidia/nemotron-speech-streaming-0_6b) | ❌ **Excluded**: non-redistributable proprietary terms |
| NVIDIA Parakeet / Canary | ❌ (English only / 4 languages) | ❌ | ✅ | [**CC-BY-4.0**](https://huggingface.co/nvidia/parakeet-tdt-1.1b) | English-only fallback at most |
| Microsoft MAI-Transcribe 1 / 1.5 | ✅ | ? | cloud | **proprietary, paid Azure API** | ❌ Not open source |
| FreeFlow (owner's link) | via Groq cloud Whisper + cloud LLM cleanup | — | — | app MIT, engines cloud | ❌ Cloud engines; ✅ the product UX pattern |
| Browser Web Speech API | ✅ | ✅ | ✅ | sends audio to Google/Apple | ❌ Privacy violation under DPDP Act |

### Bake-Off Testset & Benchmark Harness (P2-T30)

> **Status (Claude QC, 2026-11-20): NOT MEASURED YET.** WER/latency figures in the table above are *published* numbers from model cards/blogs, not our results. No consented recordings exist yet and the harness does not run models. Defaults below are **provisional** until the bake-off runs on our own audio.

- **Dataset Manifest:** 300 curated utterances (`apps/worker/data/dictation_transcripts_300.csv`): exactly 100 Hindi, 100 English, 100 Hinglish across technical, literature, and fiction domains, with quiet and ambient noise conditions.
- **Audio Directory:** `Research/_models/dictation-testset/` (ignored by git).
- **Benchmark Runner:** `apps/worker/scripts/dictation_bakeoff.py` measures WER/CER via Levenshtein edit distance, time to first word (TTFW), peak memory, and voice commands.
- **Provisional defaults (to confirm by the real bake-off):**
  1. **Hindi (`hi`):** `AI4Bharat IndicConformer 600M` (MIT, target WER ≤ 12%).
  2. **English (`en`):** `Whisper large-v3-turbo` via `faster-whisper` CPU `int8` (MIT, target WER ≤ 8%, first-words < 650 ms).
  3. **Hinglish (`hinglish`):** `Oriserve Whisper-Hindi2Hinglish-Prime` (Apache-2.0, target WER ≤ 15%).
- **Speech MCP Servers for Agent Tooling:**
  - `whisper-mcp` ([MIT](https://github.com/modelcontextprotocol/servers)): Recommended local transcription MCP server for development agents.

Sources: AI4Bharat IndicConformer (huggingface.co/ai4bharat/indic-conformer-600m-multilingual, github.com/AI4Bharat/IndicConformerASR) · Oriserve Hindi2Hinglish (oriserve.com blog, huggingface.co/Oriserve/Whisper-Hindi2Hinglish-Prime) · Trelis Tara (huggingface.co/Trelis/tara) · NVIDIA Nemotron 3.5 ASR (build.nvidia.com model card) · FreeFlow README (github.com/zachlatta/freeflow) · Microsoft MAI-Transcribe (ai.azure.com catalogue).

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
| --- | --- | --- |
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
