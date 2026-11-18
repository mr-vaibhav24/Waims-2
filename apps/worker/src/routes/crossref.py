from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from ..ai.crossref import (
    generate_crossref_xml,
    CrossrefDepositClient,
    validate_google_scholar_compliance,
    generate_scholar_meta_tags,
)

router = APIRouter(prefix="/ai/doi", tags=["doi"])


class ContributorModel(BaseModel):
    first_name: str
    last_name: str
    orcid: Optional[str] = None
    affiliation: Optional[str] = None
    role: str = "author"
    sequence: str = "additional"


class ChapterModel(BaseModel):
    chapter_id: str
    chapter_number: int
    title: str
    doi: str
    resource_pdp_url: str
    contributors: List[ContributorModel]
    first_page: Optional[int] = None
    last_page: Optional[int] = None
    abstract: Optional[str] = None


class BookModel(BaseModel):
    book_id: str
    title: str
    subtitle: Optional[str] = None
    doi: str
    resource_pdp_url: str
    isbn: Optional[str] = None
    publisher: str = "WAIMS Academic Press"
    publication_year: int = 2026
    publication_month: int = 1
    publication_day: int = 1
    contributors: List[ContributorModel]
    chapters: List[ChapterModel] = Field(default_factory=list)
    language: str = "en"
    pdf_download_url: Optional[str] = None
    abstract: str


class GenerateXmlRequest(BaseModel):
    book: BookModel
    batch_id: Optional[str] = None
    depositor_name: str = "WAIMS Automation Engine"
    depositor_email: str = "doi-admin@waims.org"


class DepositRequest(BaseModel):
    book: BookModel
    depositor_name: str = "WAIMS Automation Engine"
    depositor_email: str = "doi-admin@waims.org"
    test_mode: bool = True


@router.post("/generate-xml")
def generate_xml_endpoint(req: GenerateXmlRequest):
    """Generates Crossref Schema 5.3.1 compliant XML for book and chapter registration."""
    try:
        xml, batch_id = generate_crossref_xml(
            book=req.book.model_dump(),
            batch_id=req.batch_id,
            depositor_name=req.depositor_name,
            depositor_email=req.depositor_email,
        )
        return {
            "batch_id": batch_id,
            "xml_payload": xml,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Crossref XML generation failed")


@router.post("/deposit")
def submit_deposit_endpoint(req: DepositRequest):
    """Submits Crossref deposit payload or falls back gracefully to provisional identifier."""
    try:
        client = CrossrefDepositClient(test_mode=req.test_mode)
        res = client.submit_deposit(
            book=req.book.model_dump(),
            depositor_name=req.depositor_name,
            depositor_email=req.depositor_email,
        )
        return res
    except Exception:
        raise HTTPException(status_code=500, detail="Crossref deposit submission failed")


@router.post("/validate-scholar")
def validate_scholar_endpoint(book: BookModel):
    """Validates book publication against the 4 Google Scholar inclusion guidelines."""
    try:
        report = validate_google_scholar_compliance(book.model_dump())
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="Google Scholar compliance validation failed")
