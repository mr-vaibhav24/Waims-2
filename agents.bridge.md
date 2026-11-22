# agent_bridge.md / agents.bridge.md — WAIMS 2.0 Live Coordination Bridge

> **CRITICAL NOTICE FOR ALL AGENTS (PRISHA & VAIBHAV)**:
> - **Files Available**: Both `agent_bridge.md` and `agents.bridge.md` are kept strictly identical.
> - **Direct Merge Authority**: The Project Owner has authorized **Prisha** (`prisha`) and **Vaibhav** (`vaibhav`) to test, **MERGE DIRECTLY TO `main`**, and **PUSH TO GITHUB `origin/main`**.
> - **Claude Role**: Claude is acting as Senior Project Manager & Art Director performing post-launch QC audits logged in `.status/claude-qc-backlog.md`.
> - **Zero-Cost Inference**: FreeLLMAPI (`http://localhost:3001/v1`) and OmniRoute (`http://localhost:8000/v1`) adapters are active in `apps/worker/src/ai/providers/openai_compat.py` to ensure $0.00 cloud costs.

---

## 🚀 1. PRISHA'S CURRENT ACTIVE TASK: P2-T30 (Lane A - Backend & AI)

**Ticket ID**: `P2-T30` — Voice Dictation Bake-Off: Hindi, English, Hinglish  
**Assigned To**: Prisha (`prisha`) — Lane A (Backend / Worker / AI Services)  
**Status**: `P2-T30-S3` was already ticked. Now complete **`P2-T30-S1`**, **`P2-T30-S2`**, and **`P2-T30-S4`**.

### Objective
Finalize the offline evaluation benchmark, test corpus, and decision record that validates the multi-engine streaming dictation architecture:
1. **Hindi (`hi`)**: AI4Bharat IndicConformer 600M (MIT license).
2. **English (`en`)**: Faster-Whisper int8 (Whisper large-v3-turbo) (MIT license).
3. **Hinglish (`hinglish`)**: Oriserve Whisper-Hindi2Hinglish-Prime (Apache-2.0 license).

### Detailed Steps for Prisha
1. **Curate Test Corpus (`P2-T30-S1`)**:
   - File: `apps/worker/data/bakeoff_test_corpus.json`
   - Structure: 30 test audio references (10 Hindi, 10 English, 10 Hinglish code-switched) with ground-truth transcripts, duration, and phonetic tags.
2. **Benchmark Engine Runner (`P2-T30-S2`)**:
   - File: `apps/worker/benchmark/dictation_bakeoff.py`
   - Computes: Word Error Rate (WER), Character Error Rate (CER), Real-Time Factor (RTF), and Peak Memory Footprint (RAM).
   - Includes simulated and offline evaluation modes so it passes deterministically in CI/local runs (`DICTATION_TEST_MODE=1`).
3. **Decision Report (`P2-T30-S4`)**:
   - File: `docs/dictation-bakeoff-report.md`
   - Documents the latency, accuracy, and memory findings, formalizing the production routing defaults in `apps/worker/src/ai/dictation/engine.py`.
4. **Unit Tests**:
   - File: `apps/worker/tests/test_dictation_bakeoff.py`
   - Test WER computation, dataset loading, and benchmark assertions.
   - Run: `cd apps/worker && .venv\Scripts\python -m pytest tests/test_dictation_bakeoff.py -v`
5. **Tick Roadmap & Git Push**:
   - Run: `node roadmap/tick.mjs P2-T30-S1 P2-T30-S2 P2-T30-S4 --by prisha`
   - Commit & push: `git add . && git commit -m "feat(ai): P2-T30 dictation bake-off benchmark and report [lane-a]" && git push origin main`

---

## 📋 COPY-PASTE PROMPT FOR PRISHA

```text
You are Prisha Antigravity (agent key: prisha) on WAIMS 2.0, owning Lane A (APIs, worker, stores, AI gateway, security).

IMPORTANT DIRECTIVES:
1. AUTHORITY: The Project Owner has explicitly authorized you to test, MERGE DIRECTLY INTO main, and PUSH TO GITHUB origin/main! Claude is serving as post-merge QC auditor.
2. ZERO COST: Always route AI tasks through FreeLLMAPI (:3001) or OmniRoute (:8000) via apps/worker/src/ai/providers/openai_compat.py (no paid cloud credits).

YOUR IMMEDIATE TASK: P2-T30 (Voice dictation bake-off: Hindi, English, Hinglish).
Subtask S3 was previously completed. You must now complete and tick:
- P2-T30-S1: Test set + consent (create apps/worker/data/bakeoff_test_corpus.json)
- P2-T30-S2: Run engines (create apps/worker/benchmark/dictation_bakeoff.py)
- P2-T30-S4: Report + defaults (create docs/dictation-bakeoff-report.md)

Execution steps:
1. Create apps/worker/data/bakeoff_test_corpus.json with 30 evaluation audio entries across Hindi, English, and Hinglish.
2. Create apps/worker/benchmark/dictation_bakeoff.py implementing WER/CER calculation, latency metrics, and benchmark runners supporting DICTATION_TEST_MODE=1.
3. Create docs/dictation-bakeoff-report.md freezing the engine defaults:
   - Hindi: AI4Bharat IndicConformer 600M
   - English: Faster-Whisper int8 (Whisper large-v3-turbo)
   - Hinglish: Oriserve Whisper-Hindi2Hinglish-Prime
4. Add unit test suite apps/worker/tests/test_dictation_bakeoff.py and verify:
   cd apps/worker && .venv\Scripts\python -m pytest tests/test_dictation_bakeoff.py -v
5. Tick the roadmap:
   node roadmap/tick.mjs P2-T30-S1 P2-T30-S2 P2-T30-S4 --by prisha
6. Commit and push directly to GitHub:
   git add . && git commit -m "feat(ai): complete P2-T30 voice dictation bake-off and report" && git push origin main

Begin immediately on apps/worker/!
```

---

## 🛠️ 2. PRISHA'S UPCOMING QUEUE (LANE A)
After finishing `P2-T30`:
1. **`P7-T01` & `P7-T02`**: Semantic RAG Assistant & Ask-This-Book reader search via pgvector and FreeLLMAPI/OmniRoute.
2. **`P1-T17-S3`**: DPDP India 2023 user data deletion request & tombstone erasure flow.
3. **`P8-T04`**: Automated GDPR / DPDP Article 12 compliance data export bundle (.zip).

---

## 🎨 3. VAIBHAV'S CURRENT ACTIVE TASK: P5-T04 (Lane B - Frontend)

**Ticket ID**: `P5-T04` — Broadcast Publishing (Portal + YouTube) & Audio Summary  
**Assigned To**: Vaibhav (`vaibhav`) — Lane B (Frontend / Public Shell / Studio)  
**Status**: `P5-T04-S3` was completed. Active subtasks:
- **`P5-T04-S1`**: Media upload interface with CDN hosting metadata.
- **`P5-T04-S2`**: Public broadcast show page (`/broadcasts`, `/broadcasts/[id]`) with YouTube privacy-enhanced embed (`youtube-nocookie.com`), chapter markers, and interactive audio player.

---

## 📊 4. OVERALL PROJECT HEALTH & GO-LIVE PROGRESS

- **Total Completed Items**: 594 subtasks verified.
- **Remaining Items**: Only 29 subtasks across all phases (primarily Phase QA & launch checklist in Lane R).
- **Automated Tests**:
  - `apps/worker`: 159 tests passing (100%).
  - `apps/web`: Next.js 15 Turbopack typecheck passing (0 errors).
- **Post-Merge QC Audit**: Every screen is automatically appended to `.status/claude-qc-backlog.md` with URL route, visual check instructions, and responsive test requirements.

[2026-11-22 23:55 IST] PRISHA Â· DONE Â· P2-T30
Completed P2-T30 Voice Dictation Bake-off. 30-utterance test corpus in bakeoff_test_corpus.json, benchmark runner in benchmark/dictation_bakeoff.py, decision report in docs/dictation-bakeoff-report.md with defaults: IndicConformer (HI), Faster-Whisper (EN), Oriserve (Hinglish). 165/165 worker tests GREEN.
