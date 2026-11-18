import base64
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any

from ..ai.importers import DocxParser, PdfParser, PasteParser

router = APIRouter(prefix="/importers", tags=["importers"])
docx_parser = DocxParser()
pdf_parser = PdfParser()
paste_parser = PasteParser()


class DocxImportRequest(BaseModel):
    fileName: str
    base64Content: str


class PdfImportRequest(BaseModel):
    fileName: str
    textContent: str
    fileSizeBytes: Optional[int] = 0


class PasteImportRequest(BaseModel):
    content: str
    isHtml: Optional[bool] = False


@router.post("/docx")
async def import_docx_document(req: DocxImportRequest) -> Dict[str, Any]:
    try:
        raw_bytes = base64.b64decode(req.base64Content)
        report = docx_parser.parse_docx_bytes(raw_bytes, req.fileName)
        return report
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid DOCX file payload")
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to parse DOCX")


@router.post("/pdf")
async def import_pdf_document(req: PdfImportRequest) -> Dict[str, Any]:
    try:
        report = pdf_parser.parse_pdf_text(req.textContent, req.fileName, req.fileSizeBytes or 0)
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to parse PDF")


@router.post("/paste")
async def import_pasted_text(req: PasteImportRequest) -> Dict[str, Any]:
    try:
        report = paste_parser.parse_paste(req.content, req.isHtml or False)
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to parse paste")


class OcrPdfRequest(BaseModel):
    pdfBase64: str = Field(..., min_length=8)
    language: str = Field(default="en", pattern="^(en|hi|mixed)$")


@router.post("/ocr-pdf")
async def ocr_scanned_pdf(req: OcrPdfRequest) -> Dict[str, Any]:
    """
    P2-T28 OCR fallback for scanned PDF manuscripts using self-hosted open-source
    Tesseract (Apache-2.0) + pdftoppm (GPL separate CLI). Fails closed (503) if binaries
    are unavailable; never invents text and cleans up temporary buffers immediately.
    """
    import shutil
    import subprocess
    import tempfile
    from pathlib import Path

    try:
        raw_pdf = base64.b64decode(req.pdfBase64, validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 PDF payload")

    if len(raw_pdf) == 0 or len(raw_pdf) > 25 * 1024 * 1024 or not raw_pdf.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Invalid PDF file header or size")

    tesseract_bin = shutil.which("tesseract")
    pdftoppm_bin = shutil.which("pdftoppm")
    if not tesseract_bin or not pdftoppm_bin:
        raise HTTPException(status_code=503, detail="Scanned PDF OCR backend is not configured")

    tess_lang = "hin+eng" if req.language in ("hi", "mixed") else "eng"
    with tempfile.TemporaryDirectory(prefix="waims_ocr_") as tmpdir:
        pdf_path = Path(tmpdir) / "input.pdf"
        pdf_path.write_bytes(raw_pdf)
        page_prefix = str(Path(tmpdir) / "page")
        conv = subprocess.run(
            [pdftoppm_bin, "-png", "-r", "200", str(pdf_path), page_prefix],
            capture_output=True,
            timeout=60,
            check=False,
        )
        if conv.returncode != 0:
            raise HTTPException(status_code=503, detail="Failed to rasterize scanned PDF for OCR")

        pages = sorted(Path(tmpdir).glob("page-*.png"))
        if not pages:
            raise HTTPException(status_code=400, detail="No rasterizable pages found in PDF")

        extracted_pages = []
        for page_img in pages:
            proc = subprocess.run(
                [tesseract_bin, str(page_img), "stdout", "-l", tess_lang, "--oem", "1"],
                capture_output=True,
                timeout=30,
                check=False,
            )
            if proc.returncode == 0:
                extracted_pages.append(proc.stdout.decode("utf-8", errors="ignore").strip())

        combined = "\n\n".join(p for p in extracted_pages if p).strip()
        return {
            "text": combined,
            "pageCount": len(pages),
            "engine": f"tesseract-lstm-{tess_lang}",
        }
