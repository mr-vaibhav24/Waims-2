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
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse DOCX: {str(e)}")


@router.post("/pdf")
async def import_pdf_document(req: PdfImportRequest) -> Dict[str, Any]:
    try:
        report = pdf_parser.parse_pdf_text(req.textContent, req.fileName, req.fileSizeBytes or 0)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse PDF: {str(e)}")


@router.post("/paste")
async def import_pasted_text(req: PasteImportRequest) -> Dict[str, Any]:
    try:
        report = paste_parser.parse_paste(req.content, req.isHtml or False)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse paste: {str(e)}")
