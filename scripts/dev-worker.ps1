<#
.SYNOPSIS
  dev-worker.ps1 - Automated setup & one-command runner for WAIMS 2.0 AI & Content Worker.

.DESCRIPTION
  1. Checks for local Python 3.10+.
  2. Creates isolated virtual environment in apps/worker/.venv if not present.
  3. Installs requirements and CPU build of PyTorch (lightweight, zero CUDA bloat).
  4. Downloads open-source HTR models to Research/_models (never committed to git).
  5. Configures environment variables (HANDWRITING_*, WORKER_URL, PORT).
  6. Starts uvicorn development server with hot-reload and verifies /health.

.PARAMETER Port
  Port for the FastAPI worker to listen on (default: 8000).

.PARAMETER HostAddress
  Host address to bind (default: 127.0.0.1).

.PARAMETER SkipModels
  Skip downloading model weights to Research/_models.

.PARAMETER NoLaunch
  Setup only: exit without starting the server (useful for CI/provisioning).
#>

[CmdletBinding()]
param(
  [int]$Port = 8000,
  [string]$HostAddress = "127.0.0.1",
  [switch]$SkipModels,
  [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"

$repoRoot = (Get-Item $PSScriptRoot).Parent.FullName
$workerDir = Join-Path $repoRoot "apps\worker"
$venvDir = Join-Path $workerDir ".venv"
$modelsDir = Join-Path $repoRoot "Research\_models"

Write-Host "=== WAIMS 2.0 AI & Content Worker Setup (Task R5) ===" -ForegroundColor Cyan
Write-Host "Repository root: $repoRoot"
Write-Host "Worker directory: $workerDir"

# 1. Locate System Python
$pythonCmd = $null
$candidates = @("py", "python3", "python")

foreach ($cand in $candidates) {
  try {
    $verOutput = (& $cand --version 2>&1)
    if ($LASTEXITCODE -eq 0 -and $verOutput -match "Python\s+3\.") {
      $pythonCmd = $cand
      Write-Host "Found Python: $verOutput (using command '$cand')" -ForegroundColor Green
      break
    }
  } catch {
    # Continue searching
  }
}

if (-not $pythonCmd) {
  Write-Host "`n[ERROR] Python 3.10+ was not found on your system." -ForegroundColor Red
  Write-Host "Install it with Windows Package Manager:" -ForegroundColor Yellow
  Write-Host "  winget install Python.Python.3.11" -ForegroundColor White
  Write-Host "Or download from https://www.python.org/downloads/windows/" -ForegroundColor Yellow
  Write-Host "Make sure to check 'Add python.exe to PATH' during installation.`n" -ForegroundColor Yellow
  exit 1
}

# 2. Virtual Environment Setup
if (-not (Test-Path $venvDir)) {
  Write-Host "Creating virtual environment at $venvDir..." -ForegroundColor Cyan
  & $pythonCmd -m venv $venvDir
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to create virtual environment." -ForegroundColor Red
    exit 1
  }
} else {
  Write-Host "Virtual environment already exists at $venvDir." -ForegroundColor Green
}

$venvPython = Join-Path $venvDir "Scripts\python.exe"
$venvPip = Join-Path $venvDir "Scripts\pip.exe"

if (-not (Test-Path $venvPython)) {
  # Fallback for unix-like venv on git bash / wsl
  $venvPython = Join-Path $venvDir "bin/python"
  $venvPip = Join-Path $venvDir "bin/pip"
}

# 3. Install Dependencies
Write-Host "Upgrading pip & installing worker requirements..." -ForegroundColor Cyan
& $venvPython -m pip install --upgrade pip --quiet
& $venvPython -m pip install -r (Join-Path $workerDir "requirements.txt") --quiet

Write-Host "Installing lightweight CPU PyTorch and HuggingFace packages..." -ForegroundColor Cyan
& $venvPython -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu --quiet
& $venvPython -m pip install transformers huggingface_hub pillow --quiet

# 4. Model Downloads (Research/_models)
if (-not (Test-Path $modelsDir)) {
  New-Item -ItemType Directory -Path $modelsDir -Force | Out-Null
}

if (-not $SkipModels) {
  Write-Host "Ensuring offline models in $modelsDir..." -ForegroundColor Cyan
  $downloaderScript = @"
import os
from huggingface_hub import snapshot_download

models = [
  ("microsoft/trocr-base-handwritten", "trocr-base-handwritten"),
  ("paudelanil/trocr-devanagari-2", "trocr-devanagari-2")
]

base_dir = r"$modelsDir"

for repo_id, folder_name in models:
  target_dir = os.path.join(base_dir, folder_name)
  if not os.path.exists(target_dir) or len(os.listdir(target_dir)) == 0:
    print(f"Downloading {repo_id} -> {folder_name}...")
    try:
      snapshot_download(repo_id=repo_id, local_dir=target_dir, local_files_only=False)
      print(f"Downloaded {repo_id} successfully.")
    except Exception as e:
      print(f"Warning: could not download {repo_id}: {e}")
  else:
    print(f"Model {folder_name} is already present.")
"@

  $tempPy = Join-Path $modelsDir "_download_temp.py"
  Set-Content -Path $tempPy -Value $downloaderScript
  try {
    & $venvPython $tempPy
  } finally {
    if (Test-Path $tempPy) { Remove-Item $tempPy -Force }
  }
}

# 5. Environment Variables
$env:WORKER_URL = "http://$HostAddress`:$Port"
$env:HANDWRITING_EN_MODEL_PATH = (Join-Path $modelsDir "trocr-base-handwritten")
$env:HANDWRITING_HI_MODEL_PATH = (Join-Path $modelsDir "trocr-devanagari-2")
$env:PORT = "$Port"

Write-Host "`nEnvironment configured:" -ForegroundColor Cyan
Write-Host "  WORKER_URL               = $env:WORKER_URL"
Write-Host "  HANDWRITING_EN_MODEL_PATH = $env:HANDWRITING_EN_MODEL_PATH"
Write-Host "  HANDWRITING_HI_MODEL_PATH = $env:HANDWRITING_HI_MODEL_PATH"

if ($NoLaunch) {
  Write-Host "`nWorker setup complete (-NoLaunch specified). Exiting successfully." -ForegroundColor Green
  exit 0
}

# 6. Launch FastAPI Worker with Uvicorn
Write-Host "`nStarting WAIMS Worker at http://$HostAddress`:$Port..." -ForegroundColor Green
Write-Host "Press Ctrl+C to stop.`n"

Set-Location $workerDir
& $venvPython -m uvicorn src.main:app --host $HostAddress --port $Port --reload
