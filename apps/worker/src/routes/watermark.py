import base64
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ..ai.watermark import default_pdf_watermarker

router = APIRouter(prefix="/ai/watermark", tags=["watermark"])


class WatermarkPdfRequest(BaseModel):
    user_id: str
    user_email: str
    user_name: str
    book_id: str
    book_title: str
    pdf_base64: str


class WatermarkPdfResponse(BaseModel):
    watermarked_pdf_base64: str
    user_hash: str
    watermark_text: str
    applied_at: str


@router.post("/pdf", response_model=WatermarkPdfResponse)
def watermark_pdf(request: WatermarkPdfRequest):
    try:
        pdf_bytes = base64.b64decode(request.pdf_base64)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 payload")

    result = default_pdf_watermarker.watermark_pdf_bytes(
        pdf_bytes=pdf_bytes,
        user_id=request.user_id,
        user_email=request.user_email,
        user_name=request.user_name,
        book_id=request.book_id,
        book_title=request.book_title,
    )

    encoded = base64.b64encode(result["watermarked_bytes"]).decode("utf-8")

    return WatermarkPdfResponse(
        watermarked_pdf_base64=encoded,
        user_hash=result["user_hash"],
        watermark_text=result["watermark_text"],
        applied_at=result["applied_at"],
    )
