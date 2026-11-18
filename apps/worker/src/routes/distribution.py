from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from ..ai.distribution import (
    calculate_pod_spine,
    validate_pod_specifications,
    generate_onix3_xml,
    verify_spoken_ai_disclosure,
    evaluate_audio_distribution_eligibility,
)

router = APIRouter(prefix="/ai/distribution", tags=["distribution"])


class SpineCalculationRequest(BaseModel):
    page_count: int = Field(ge=24)
    trim_size: str = "royal_octavo"
    paper_type: str = "cream_70gsm"


class PodValidationRequest(BaseModel):
    page_count: int
    trim_size: str = "royal_octavo"
    paper_type: str = "cream_70gsm"
    interior_dpi: int = 300
    cover_dpi: int = 300
    cmyk_color_space: bool = True


class OnixContributorModel(BaseModel):
    sequence: str = "first"
    role: str = "author"
    name: str
    biography: Optional[str] = None


class OnixProductModel(BaseModel):
    record_reference: str
    isbn13: str
    title: str
    subtitle: Optional[str] = None
    contributors: List[OnixContributorModel]
    publication_date: str
    publisher: str = "WAIMS Academic Press"
    subject_code_bisac: str = "LCO000000"
    subject_code_thema: str = "JB"
    description: str
    price_inr: float = 799.0
    price_usd: float = 19.99
    language: str = "en"
    product_form: str = "EA"


class AudioEligibilityRequest(BaseModel):
    narration_type: str = "ai_generated"
    lead_transcript: Optional[str] = None
    spoken_disclosure_verified: Optional[bool] = None


@router.post("/pod/calculate-spine")
def calculate_spine_endpoint(req: SpineCalculationRequest):
    """Calculates POD spine width and full wrap cover dimensions."""
    try:
        calc = calculate_pod_spine(
            page_count=req.page_count,
            trim_size=req.trim_size,
            paper_type=req.paper_type,
        )
        return calc
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid POD spine calculation parameters")


@router.post("/pod/validate")
def validate_pod_endpoint(req: PodValidationRequest):
    """Validates interior and cover specifications against Indian POD standards."""
    try:
        report = validate_pod_specifications(
            page_count=req.page_count,
            trim_size=req.trim_size,
            paper_type=req.paper_type,
            interior_dpi=req.interior_dpi,
            cover_dpi=req.cover_dpi,
            cmyk_color_space=req.cmyk_color_space,
        )
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="POD specification validation failed")


@router.post("/ebook/generate-onix")
def generate_onix_endpoint(req: OnixProductModel):
    """Generates ONIX Release 3.0 XML metadata for Google Play Books, Amazon, and Indian aggregators."""
    try:
        xml = generate_onix3_xml(req.model_dump())
        return {"xml_payload": xml}
    except Exception:
        raise HTTPException(status_code=500, detail="ONIX XML generation failed")


@router.post("/audio/evaluate-eligibility")
def evaluate_audio_endpoint(req: AudioEligibilityRequest):
    """Evaluates channel eligibility for audiobooks and enforces Audible strict human policy."""
    try:
        spoken_verified = req.spoken_disclosure_verified
        if spoken_verified is None:
            spoken_verified = verify_spoken_ai_disclosure(req.lead_transcript or "")

        result = evaluate_audio_distribution_eligibility(
            narration_type=req.narration_type,
            spoken_disclosure_verified=spoken_verified,
        )
        return {
            "narration_type": req.narration_type,
            "spoken_disclosure_verified": spoken_verified,
            "channels": result,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Audio eligibility evaluation failed")

