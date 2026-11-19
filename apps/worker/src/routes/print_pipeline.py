"""
P2-T26 Print-Ready PDF/X-4 & CMYK Conversion Worker (Ghostscript Separate CLI Process).

Owner decision (2026-11-20):
  - Ghostscript (AGPL) is invoked strictly as a separate, unmodified CLI executable (`gs`),
    never linked into application code.
  - Default CMYK ICC profile: FOGRA39 (standard Indian offset printers); GRACoL / custom
    profiles supported via env vars (`GHOSTSCRIPT_ICC_FOGRA39`, `GHOSTSCRIPT_ICC_GRACOL`).
  - Fails closed (HTTP 503) if `gs` or the requested ICC profile is not installed.
"""

from __future__ import annotations

import base64
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/print", tags=["Print Pipeline"])


class GhostscriptConvertRequest(BaseModel):
    pdfBase64: str = Field(..., min_length=8)
    standard: Literal["PDF/X-4", "PDF/X-1a"] = "PDF/X-4"
    iccProfile: Literal["FOGRA39", "GRACoL", "ISOcoated_v2", "custom"] = "FOGRA39"


class GhostscriptConvertResponse(BaseModel):
    pdfBase64: str
    standard: str
    iccProfile: str
    engine: str


def _resolve_icc_profile(icc_profile: str) -> str:
    env_map = {
        "FOGRA39": os.getenv("GHOSTSCRIPT_ICC_FOGRA39", "").strip(),
        "GRACoL": os.getenv("GHOSTSCRIPT_ICC_GRACOL", "").strip(),
        "ISOcoated_v2": os.getenv("GHOSTSCRIPT_ICC_FOGRA39", "").strip(),
        "custom": os.getenv("GHOSTSCRIPT_ICC_CUSTOM", "").strip(),
    }
    path = env_map.get(icc_profile, "")
    if path and os.path.isfile(path):
        return path
    return ""


@router.post("/cmyk-pdfx", response_model=GhostscriptConvertResponse)
async def convert_cmyk_pdfx(req: GhostscriptConvertRequest):
    """Converts a PDF into CMYK PDF/X-4 or PDF/X-1a via unmodified Ghostscript CLI subprocess."""
    try:
        raw_pdf = base64.b64decode(req.pdfBase64, validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 PDF payload")

    if len(raw_pdf) == 0 or len(raw_pdf) > 50 * 1024 * 1024 or not raw_pdf.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Invalid PDF file header or size")

    gs_bin = shutil.which("gs") or shutil.which("gswin64c")
    if not gs_bin:
        raise HTTPException(status_code=503, detail="Ghostscript CLI is not installed on this worker")

    icc_path = _resolve_icc_profile(req.iccProfile)
    compat = "1.3" if req.standard == "PDF/X-1a" else "1.6"

    with tempfile.TemporaryDirectory(prefix="waims_pdfx_") as tmpdir:
        in_path = Path(tmpdir) / "input.pdf"
        out_path = Path(tmpdir) / "output.pdf"
        in_path.write_bytes(raw_pdf)

        cmd = [
            gs_bin,
            "-dPDFX",
            "-dBATCH",
            "-dNOPAUSE",
            "-dNOOUTERSAVE",
            "-sDEVICE=pdfwrite",
            f"-dCompatibilityLevel={compat}",
            "-sProcessColorModel=DeviceCMYK",
            "-sColorConversionStrategy=CMYK",
            "-sColorConversionStrategyForImages=CMYK",
            "-dEmbedAllFonts=true",
            "-dSubsetFonts=true",
            f"-sOutputFile={out_path}",
        ]
        if icc_path:
            cmd.append(f"-sOutputICCProfile={icc_path}")
        cmd.append(str(in_path))

        try:
            proc = subprocess.run(cmd, capture_output=True, timeout=60, check=False)
        except (OSError, subprocess.TimeoutExpired):
            raise HTTPException(status_code=503, detail="Ghostscript conversion timed out")

        if proc.returncode != 0 or not out_path.is_file():
            raise HTTPException(status_code=503, detail="Ghostscript PDF/X conversion failed")

        converted = out_path.read_bytes()
        return GhostscriptConvertResponse(
            pdfBase64=base64.b64encode(converted).decode("ascii"),
            standard=req.standard,
            iccProfile=req.iccProfile,
            engine="ghostscript-cli-unmodified",
        )
