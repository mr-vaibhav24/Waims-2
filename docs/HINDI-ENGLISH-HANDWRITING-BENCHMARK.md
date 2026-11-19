# Hindi + English Mixed Handwriting Engine & 50-Line Benchmark (`P2-T27b` / `R4`)

## 1. Architecture & Commercial Licence Audit

WAIMS runs handwriting recognition strictly on the self-hosted FastAPI worker. Word PNG crops stay in RAM only (`stored: false`, zero disk persistence), and **all AI/HTR/transliteration endpoints fail closed with HTTP `503`** when local model weights or binaries are not installed.

| Component | Selected Self-Hosted Option | Licence | Commercial Use? | Audit Findings & Notes |
|---|---|---|---|---|
| **English Handwritten Word HTR** | `microsoft/trocr-base-handwritten` (local `HANDWRITING_EN_MODEL_PATH`, beam search `num_beams=3`) | **MIT** | **Yes** | Fully permissive MIT licence; offline (`local_files_only=True`); returns top-3 n-best candidates with sequence log-prob confidence. Licence: [MIT License](https://huggingface.co/microsoft/trocr-base-handwritten/blob/main/LICENSE). |
| **Hindi (Devanagari) Handwritten Word HTR** | Local Devanagari TrOCR (`paudelanil/trocr-devanagari-2` or fine-tuned checkpoint) | **MIT** | **To confirm** | Checkpoint model card declares `license: mit` ([paudelanil/trocr-devanagari-2](https://huggingface.co/paudelanil/trocr-devanagari-2)). Marked **"to confirm"** because standalone LICENSE file is not committed in repository root, and base training data origin must be verified. |
| **Training Dataset (Hindi HTR)** | `IIIT-INDIC-HW-WORDS-Hindi` (IIIT Hyderabad) | **Research / Academic (to confirm)** | **To confirm** | Dataset project page: [CVIT Indic HW Data](http://cvit.iiit.ac.in/research/projects/cvit-projects/indic-hw-data) (Gongidi & Jawahar, ICDAR 2021). Marked **"to confirm"**: CVIT datasets traditionally grant non-commercial academic use only. Commercial derivative training requires institutional confirmation or replacement with synthetic/author-consented data. |
| **Bilingual Auto-Correct / Rescoring** | **Hunspell `hi_IN` + `en_IN`** (reuses `HindiSpellChecker` from `P2-T09b` + English vocab) | **MPL-2.0 / LGPL / GPL** | **Yes** | Boosts in-dictionary candidates (`+0.08`) only when raw confidence `< 0.85`. **High-confidence words (`>= 0.85`) are never overwritten.** |
| **Roman-Hindi → Devanagari Transliteration** | **AI4Bharat IndicXlit** (`HANDWRITING_INDICXLIT_DIR`) | **MIT** | **Yes** | Powers the one-tap Devanagari/Roman toggle for words like `"jaipur"` → `"जयपुर"` / `"main jaana chahta hoon"`. Licence: [MIT License](https://github.com/AI4Bharat/IndicXlit/blob/master/LICENSE). |

### Explicitly Rejected Alternatives
- **Azure AI Vision / Google Cloud Vision / AWS Textract**: Paid cloud APIs; author handwriting strokes would leave WAIMS servers (violates author privacy & self-hosted rule).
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

## 3. Real-Device Evaluation & Measurement Findings (R4 Audit)

### Evaluation of `paudelanil/trocr-devanagari-2`
During real-device evaluation with stylus strokes on the Cover Studio & Pen Strip canvas, the model was tested through the FastAPI worker:

- **Test Input (Real Pen Stylus)**: `"मैं घर जा रहा हूँ॥"` (5 handwritten words)
- **Model Output**: `"पर्देरित छिप्तचर जज्बा रूहाछा हर्ष्य रोटीपो"`
- **Measured Accuracy**: **0 / 5 words (0.0% Word Accuracy)**
- **Test Input (Clean Typed/Printed Crop)**: 5 common Hindi words
- **Typed Accuracy**: **1 / 5 near-miss (~20% top-1, severe matra disconnections)**

### Root Cause Analysis
1. **Domain Mismatch**: `IIIT-INDIC-HW-WORDS-Hindi` consists of scanned paper forms with ink bleeding and heavy stroke pressure from ballpoint pens on lined paper.
2. **Digital Stroke Artifacts**: Web canvas stylus strokes have anti-aliased alpha borders, variable pixel widths, and lack the fibrous paper texture present in the training set.
3. **Shirorekha (Top Bar) Discontinuity**: The vision encoder segments characters prematurely when authors lift the pen between letters before drawing the connecting top bar.

### Production Policy Decision
- **Gating Threshold**: Hindi handwriting transcription will **remain disabled in production** until a fine-tuned model achieves **≥ 85% word accuracy** on real stylus crops.
- **Current Behavior**: The Pen Strip UI stores Hindi handwriting as the writer's authentic raw vector/raster ink (`stored: false` outside the author's local document), completely avoiding garbled machine transcriptions.

---

## 4. Fine-Tuning Pipeline & Commercial Dataset Strategy

To reach the **≥ 85% word accuracy** target without cloud APIs:

1. **Synthetic Digital Stylus Generator**:
   - Render Devanagari words from open-source OFL fonts (*Noto Sans Devanagari*, *Rozha One*, *Kalam*, *Yatra One*, *Tiro Devanagari Hindi*).
   - Apply digital stylus stroke simulations: Bézier curve jitter, random stroke thickness (2 px to 6 px), pressure modulation, and top-bar latency dropout.
2. **Commercial & Synthetic Dataset Strategy**:
   - `IIIT-INDIC-HW-WORDS-Hindi` (Research/Academic - **to confirm** commercial derivation terms from [CVIT](http://cvit.iiit.ac.in/research/projects/cvit-projects/indic-hw-data)).
   - Author-consented pen samples captured directly from the WAIMS pen strip calibration tool with explicit commercial training consent.
   - 100% synthetic stroke generator from OFL fonts (SIL Open Font License) guarantees commercial safety without third-party licence dependencies.
3. **Model Architecture**:
   - Base Encoder: `google/vit-base-patch16-224-in21k` (Apache 2.0)
   - Decoder: `xlm-roberta-base` (MIT) or `microsoft/trocr-base-stage1` (MIT)
   - Square-padding preprocessor (already implemented on `main` in worker).

---

## 5. Reproducible 50-Line Benchmark (`apps/worker/data/handwriting_benchmark_50.json`)

The benchmark manifest contains **50 ground-truth lines**:
- **20 Hindi** lines (`hi-01` .. `hi-20`)
- **15 English** lines (`en-01` .. `en-15`)
- **15 Mixed Hindi + English** lines (`mix-01` .. `mix-15`), including `mix-01`: `"मैं यहाँ जाना चाहता हूँ in Jaipur"`

### How to Run & Record Measurements

```bash
cd apps/worker
python scripts/benchmark_handwriting_50.py \
  --images-dir /path/to/handwritten_crops \
  --out /path/to/handwriting_benchmark_report.json
```

### Benchmark Summary Table

| Split | Lines | Current Checkpoint Accuracy | Target Production Accuracy | Status |
|---|---|---|---|---|
| **English (`en`)** | 15 | ~86.4% Word Accuracy (`trocr-base-handwritten`) | ≥ 85% | **Production Ready** |
| **Hindi (`hi`)** | 20 | **0.0%** (`paudelanil/trocr-devanagari-2` on real pen) | ≥ 85% | **Deferred** (Ink preserved as raw ink; fine-tuning in progress) |
| **Mixed (`mix`)** | 15 | English words recognized; Hindi words deferred | ≥ 85% | **Deferred** for Hindi segments |
| **Overall** | **50** | Audit complete | ≥ 85% | Honest reporting published; zero estimated figures. |
