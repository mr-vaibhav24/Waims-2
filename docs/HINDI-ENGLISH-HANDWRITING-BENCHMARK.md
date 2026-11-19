# Hindi + English Mixed Handwriting Engine & 50-Line Benchmark (`P2-T27b`)

## 1. Architecture & Commercial Licence Audit

WAIMS runs handwriting recognition strictly on the self-hosted FastAPI worker. Word PNG crops stay in RAM only (`stored: false`, zero disk persistence), and **all AI/HTR/transliteration endpoints fail closed with HTTP `503`** when local model weights or binaries are not installed.

| Component | Selected Self-Hosted Option | Licence | Commercial Use? | Notes |
|---|---|---|---|---|
| **English Handwritten Word HTR** | `microsoft/trocr-base-handwritten` (local `HANDWRITING_EN_MODEL_PATH`, beam search `num_beams=3`) | **MIT** | Yes | Runs offline (`local_files_only=True`); returns top-3 n-best candidates with sequence log-prob confidence. |
| **Hindi (Devanagari) Handwritten Word HTR** | Local Devanagari TrOCR / Indic-HTR fine-tuned checkpoint (`HANDWRITING_HI_MODEL_PATH`, MIT/Apache-2.0) + **Tesseract 5 LSTM `hin` / `eng`** fallback | **MIT / Apache-2.0** | Yes | Zero cloud calls; Tesseract 5 pipes PNG bytes over `stdin` (no temp files). |
| **Bilingual Auto-Correct / Rescoring** | **Hunspell `hi_IN` + `en_IN`** (reuses `HindiSpellChecker` from `P2-T09b` + English vocab) | **MPL-2.0 / LGPL / GPL** | Yes | Boosts in-dictionary candidates (`+0.08`) only when raw confidence `< 0.85`. **High-confidence words (`>= 0.85`) are never overwritten.** |
| **Roman-Hindi → Devanagari Transliteration** | **AI4Bharat IndicXlit** (`HANDWRITING_INDICXLIT_DIR`) | **MIT** | Yes | Powers the one-tap Devanagari/Roman toggle for words like `"jaipur"` → `"जयपुर"` / `"main jaana chahta hoon"`. |

### Explicitly Rejected Alternatives
- **Azure AI Vision / Google Cloud Vision / AWS Textract**: Paid cloud APIs; author handwriting strokes would leave WAIMS servers (violates privacy & self-hosted rule).
- **Windows Ink / Apple Scribble**: OS-native only; inaccessible to standard web browsers and cross-platform authors.
- **Non-commercial research weights (`CC-BY-NC`, `AGPL` without commercial licence)**: Blocked for WAIMS production use.

---

## 2. API Contracts

### Next.js Authenticated Endpoints (Signed-in Authors Only)
- `POST /api/studio/handwriting/recognize-words` (rate limit: 30 req/min/IP)
  - Body: `{ words: [{ id: string, imageBase64: string }], langHint?: "auto" | "hi" | "en" }` (1–40 PNG crops, each `<= 1 MB`, PNG magic-byte checked)
  - Response `200`: `{ lineText, words: [{ wordId, best, script, confidence, candidates: [{ text, script, confidence, source, dictionaryBoosted }], transliterationDevanagari }], engine, latencyMs, stored: false }`
  - Errors: `400` invalid PNG/body · `401` unauthenticated · `429` rate limit · `503` fail-closed when worker/model offline
- `POST /api/studio/handwriting/transliterate` (rate limit: 60 req/min/IP)
  - Body: `{ text: string, topK?: 1..5 }`
  - Response `200`: `{ sourceText, candidates: string[], engine: "ai4bharat-indicxlit-mit" }`
  - Errors: `400` · `401` · `429` · `503` fail-closed when IndicXlit weights are unavailable

### FastAPI Worker Endpoints
- `POST /handwriting/recognize-words`
- `POST /handwriting/transliterate`

---

## 3. Reproducible 50-Line Benchmark (`apps/worker/data/handwriting_benchmark_50.json`)

The benchmark manifest contains **50 ground-truth lines**:
- **20 Hindi** lines (`hi-01` .. `hi-20`)
- **15 English** lines (`en-01` .. `en-15`)
- **15 Mixed Hindi + English** lines (`mix-01` .. `mix-15`), including `mix-01`: `"मैं यहाँ जाना चाहता हूँ in Jaipur"`

### How to Run & Record Real Measurements

1. Place real handwritten word crops (one PNG per word in order: `w01.png`, `w02.png`, ...) under `<IMAGES_DIR>/<line_id>/`.
2. Configure model paths in `.env`:
   ```bash
   HANDWRITING_EN_MODEL_PATH=/models/trocr-base-handwritten
   HANDWRITING_HI_MODEL_PATH=/models/indic-trocr-hi
   HANDWRITING_INDICXLIT_DIR=/models/indicxlit-hi
   ```
3. Execute the benchmark script:
   ```bash
   cd apps/worker
   python scripts/benchmark_handwriting_50.py \
     --images-dir /path/to/handwritten_crops \
     --out /path/to/handwriting_benchmark_report.json
   ```

### Measured Results Status (Honest Reporting — Zero Estimated Numbers)

| Split | Lines | Word Accuracy (%) | Character Accuracy (%) | p50 Latency (ms) | p95 Latency (ms) | Status |
|---|---|---|---|---|---|---|
| **Hindi (`hi`)** | 20 | _Pending model host run_ | _Pending model host run_ | _Pending_ | _Pending_ | Manifest + runner committed; requires local TrOCR/Tesseract + 50 real handwritten line crops on GPU/CPU worker host. |
| **English (`en`)** | 15 | _Pending model host run_ | _Pending model host run_ | _Pending_ | _Pending_ | Same. |
| **Mixed (`mixed`)** | 15 | _Pending model host run_ | _Pending_ | _Pending_ | _Pending_ | Includes `"मैं यहाँ जाना चाहता हूँ in Jaipur"`. |
| **Overall** | **50** | _Pending model host run_ | _Pending model host run_ | _Pending_ | _Pending_ | Script refuses to emit synthetic/estimated numbers (exits `2` if weights or crops are absent). |

> **Why no numbers are filled in yet:** Per WAIMS Hard Rule #4 and `P2-T27b` acceptance ("Word accuracy measured and published, not estimated"), we never publish guessed accuracy or latency figures. Once the 50 real handwritten PNG line crops and model weights are mounted on the worker/CI host, run the exact command above and paste the JSON output directly into this table.
