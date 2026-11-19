# WAIMS 2.0 AI & Content Worker

Microservice built with FastAPI backing WAIMS 2.0:
- Qrate assessment scoring and rubric evaluation
- Handwritten text recognition (HTR) for English (`trocr-base-handwritten`) and Hindi (`paudelanil/trocr-devanagari-2` / custom fine-tuned Devanagari)
- Text-to-speech (TTS) & read-along word timing alignment
- AI writing assistant & Ollama / HuggingFace local provider gateway
- Manuscript document extraction (.docx / PDF) and print rendering pipeline

---

## Quick Start (One Command)

From the repository root on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/dev-worker.ps1
```

This automated script:
1. Detects Python 3.10+ (or provides quick winget/python.org install instructions).
2. Creates an isolated virtual environment in `apps/worker/.venv`.
3. Installs requirements and the lightweight **CPU build of PyTorch** (`torch`, `torchvision`).
4. Downloads HTR and TTS models locally into `Research/_models` (cached and strictly gitignored).
5. Configures all required environment variables (`HANDWRITING_*`, `WORKER_URL`, `PORT`).
6. Starts the FastAPI uvicorn server at `http://127.0.0.1:8000` with hot reloading and verifies `/health`.

---

## Manual Developer Setup

If you prefer manual setup or are on macOS/Linux:

### 1. Create and Activate Virtual Environment
```bash
cd apps/worker
python3 -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
```

### 2. Install Dependencies
```bash
pip install --upgrade pip
pip install -r requirements.txt
# Install CPU PyTorch build (saves several gigabytes vs CUDA build in development):
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install transformers huggingface_hub pillow
```

### 3. Download Local Models (Weights Never in Git)
Create directory `Research/_models` at the repository root and download weights:
```python
from huggingface_hub import snapshot_download
# English TrOCR
snapshot_download(repo_id="microsoft/trocr-base-handwritten", local_dir="Research/_models/trocr-base-handwritten")
# Hindi Devanagari TrOCR
snapshot_download(repo_id="paudelanil/trocr-devanagari-2", local_dir="Research/_models/trocr-devanagari-2")
```

### 4. Configure Environment
Copy `.env.example` to `.env`:
```ini
WORKER_URL=http://127.0.0.1:8000
PORT=8000
HANDWRITING_EN_MODEL_PATH=../../Research/_models/trocr-base-handwritten
HANDWRITING_HI_MODEL_PATH=../../Research/_models/trocr-devanagari-2
```

### 5. Run the Worker
```bash
uvicorn src.main:app --host 127.0.0.1 --port 8000 --reload
```

---

## Health Check & Verification

Verify worker status:
```bash
curl http://127.0.0.1:8000/health
```
Response:
```json
{"status":"healthy","service":"waims-worker"}
```

---

## Architectural Hard Rules
1. **Fail Closed (HTTP 503)**: If a model checkpoint is absent, inference endpoints return `503 Service Unavailable`. They never invent or hallucinate synthetic outputs.
2. **Zero Disk Leaks**: All canvas PNG crops and temporary audio buffers stay in RAM (`stored: false`). No unencrypted files persist on disk.
3. **No Model Weights in Git**: All checkpoints are stored in `Research/_models/` (enforced via `.gitignore`).
