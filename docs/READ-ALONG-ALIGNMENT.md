# Read-Along Audio & P3-T03 Commercial-Licence Forced Alignment

## Timing Honesty Contract (`timingSource`)
Both `POST /api/reader/read-along` (Next.js) and `POST /tts/read-along` (FastAPI worker) always include:

- `timingSource: "estimated" | "aligned"`
- `alignerEngine: string`

`timingSource` is `"aligned"` **only** when a real acoustic forced aligner executed on the synthesized audio bytes. When no acoustic model is loaded on the worker host, timings are explicitly labeled `"estimated"` (`alignerEngine: "proportional_estimate"`). Calling `POST /tts/align` (or `POST /tts/read-along` with `requireAligned: true`) fails closed with **HTTP 503** instead of inventing aligned timestamps.

## Licence Audit (Commercial Use Permitted)

| Engine / Model | Licence | Status | Notes |
|---|---|---|---|
| `faster-whisper` + CTranslate2 + Whisper (`small.en` / `small`) | **MIT** | **Approved** | Self-hosted CPU/GPU word-level acoustic timestamps for EN + HI |
| `facebook/wav2vec2-base-960h` (CTC forced alignment) | **Apache-2.0** | **Approved** | Self-hosted English acoustic CTC model |
| `ai4bharat/indicwav2vec-hindi` (CTC forced alignment) | **MIT** | **Approved** | Self-hosted Hindi acoustic CTC model |
| `torchaudio.pipelines.MMS_FA` | CC-BY-NC-4.0 | **Rejected** | Non-commercial licence |
| `aeneas` | AGPL-3.0 | **Rejected** | Copyleft restriction for linked library |
| Cloud alignment APIs | Commercial / Paid | **Rejected** | Violates open-source-first & zero-third-party-audio policy |

## Environment Configuration (`.env.example`)
- `READ_ALONG_ALIGNER_BACKEND=` (`faster_whisper` or empty for labeled `estimated` fallback)
- `READ_ALONG_ALIGNER_MODEL_EN=` (local path or HF ID for English MIT/Apache-2.0 model)
- `READ_ALONG_ALIGNER_MODEL_HI=` (local path or HF ID for Hindi MIT model)
