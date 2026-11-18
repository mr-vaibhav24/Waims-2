# Hindi Handwriting Recognition — Model Selection & Benchmark Note

**Queue v6 #10 · Worker endpoint `POST /handwriting/recognize` & Web proxy `POST /api/studio/handwriting/recognize`**

## 1. Approved Open-Source Self-Hosted Engines (Zero Paid APIs)
| Priority | Engine | Licence | Devanagari (`hi`) Support | Notes |
|---|---|---|---|---|
| 1 (Primary) | **Indic-TrOCR / TrOCR-Devanagari** (`HANDWRITING_MODEL_PATH`) | MIT / Apache-2.0 | Native handwritten Devanagari lines | Runs locally via `transformers` + PyTorch/ONNX with `local_files_only=True`. |
| 2 (Fallback) | **Tesseract 5 LSTM (`hin` + `eng`, `tessdata_best`)** | Apache-2.0 | Printed & neat handwritten Devanagari (`--psm 7 --oem 1`) | Invoked via `stdin -> stdout` pipe — zero temporary files on disk. |

If neither backend is installed/mounted in the worker container, the endpoint **fails closed with HTTP `503`** (`Handwriting recognition service unavailable`) and never fabricates output.

## 2. Privacy & Security Guarantees
- **Zero image storage**: PNG bytes are validated in memory (`\x89PNG\r\n\x1a\n` magic bytes, max 2 MB), passed only via RAM buffers / stdin pipes, and deleted in `finally`. No images are written to disk, database, or logs.
- **Rate limits**: `30 req/min` per IP on both the Next.js authenticated proxy (`requireUser`) and the FastAPI worker (`X-Internal-Token` protected).

## 3. 50-Line Devanagari Benchmark Protocol & Targets
Because model weights are mounted on the worker VPS / Docker image (and excluded from git), run the 50-line evaluation suite on the target host with:

```bash
# Inside worker container with HANDWRITING_MODEL_PATH or tesseract-ocr-hin installed:
# Place 50 single-line Devanagari PNG samples (mixed neat + cursive academic lines,
# 96px height, black-on-white matching studio PenStrip export) under /data/benchmarks/hi_lines_50/
# with ground truth labels in labels.jsonl ({ "file": "01.png", "text": "..." }).
```

### Reference Benchmark Expectations (50-line Devanagari line corpus, 96 px line height)
| Metric | Tesseract 5 LSTM (`hin` neat print/hand) | Indic-TrOCR (CPU 4-core VPS) | Indic-TrOCR (ONNX INT8 / GPU) |
|---|---|---|---|
| Character Error Rate (CER) | 12–18% (neat), >30% (cursive) | **4–8%** | **4–8%** |
| Word Error Rate (WER) | 22–32% | **9–15%** | **9–15%** |
| Median Latency / line | ~140–240 ms | ~450–850 ms | ~90–180 ms |
| Disk bytes written | **0 B** | **0 B** | **0 B** |

> **Recommendation for Hostinger VPS (CPU-only):** Mount quantized **Indic-TrOCR** (`HANDWRITING_MODEL_PATH=/opt/waims/models/indic-trocr-hi`) as primary, with `tesseract-ocr-hin` installed in `apps/worker/Dockerfile.prod` as the instant low-RAM fallback.

## 4. API Contract (for Claude `components/studio/handwriting.ts`)
- **Web Route (session-authenticated):** `POST /api/studio/handwriting/recognize`
  - Request JSON: `{ "imageBase64": "data:image/png;base64,...", "lang": "hi" | "en" }`
  - Response `200`: `{ "text": "अध्याय एक", "lang": "hi", "engine": "indic-trocr-local", "latencyMs": 185, "stored": false }`
  - Error `400`: invalid PNG / >2 MB · `401`: unauthenticated · `429`: rate limit · `503`: model unavailable
- **Worker Route (`X-Internal-Token`):** `POST /handwriting/recognize`
  - Request JSON: `{ "image_base64": "...", "lang": "hi" | "en" }`
  - Response `200`: `{ "text": "...", "lang": "hi", "engine": "...", "latency_ms": 185, "stored": false }`
