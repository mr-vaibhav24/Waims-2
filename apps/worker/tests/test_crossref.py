import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.crossref import (
    generate_crossref_xml,
    CrossrefDepositClient,
    validate_google_scholar_compliance,
    generate_scholar_meta_tags,
    escape_xml,
)

client = TestClient(app)

SAMPLE_BOOK = {
    "book_id": "charaka-samhita-vol1",
    "title": "Charaka Samhita: Critical Edition & Analysis",
    "subtitle": "Volume 1: Sutrasthana",
    "doi": "10.60142/waims.2026.01.charaka",
    "resource_pdp_url": "https://waims.org/books/charaka-samhita-vol1",
    "isbn": "978-1-60142-001-5",
    "publisher": "WAIMS Academic Press",
    "publication_year": 2026,
    "publication_month": 3,
    "publication_day": 15,
    "contributors": [
        {
            "first_name": "Vaibhav",
            "last_name": "Chordia",
            "orcid": "https://orcid.org/0000-0002-1825-0097",
            "affiliation": "WAIMS Research Institute",
            "role": "author",
            "sequence": "first",
        },
        {
            "first_name": "Prisha",
            "last_name": "Dev",
            "role": "author",
            "sequence": "additional",
        },
    ],
    "chapters": [
        {
            "chapter_id": "ch1-ayurveda-origin",
            "chapter_number": 1,
            "title": "Quest for Longevity & Ancient Medicine",
            "doi": "10.60142/waims.2026.01.charaka.ch01",
            "resource_pdp_url": "https://waims.org/books/charaka-samhita-vol1/ch1",
            "contributors": [
                {
                    "first_name": "Vaibhav",
                    "last_name": "Chordia",
                    "role": "author",
                    "sequence": "first",
                }
            ],
            "first_page": 1,
            "last_page": 42,
            "abstract": "Foundational exploration of longevity and holistic medicine principles.",
        }
    ],
    "language": "en",
    "pdf_download_url": "https://waims.org/downloads/charaka-vol1.pdf",
    "abstract": "A comprehensive critical analysis and English commentary on Charaka Samhita Sutrasthana with philological and botanical notes.",
}


def test_escape_xml():
    assert escape_xml("Salt & Pepper <Spices> \"Organic\"") == "Salt &amp; Pepper &lt;Spices&gt; &quot;Organic&quot;"
    assert escape_xml("") == ""
    assert escape_xml(None) == ""


def test_generate_crossref_xml():
    xml, batch_id = generate_crossref_xml(SAMPLE_BOOK, depositor_name="WAIMS Test Admin", depositor_email="test@waims.org")
    assert '<?xml version="1.0" encoding="UTF-8"?>' in xml
    assert '<doi_batch version="5.3.1"' in xml
    assert f"<doi_batch_id>{batch_id}</doi_batch_id>" in xml
    assert "<depositor_name>WAIMS Test Admin</depositor_name>" in xml
    assert "<email_address>test@waims.org</email_address>" in xml
    assert "<title>Charaka Samhita: Critical Edition &amp; Analysis</title>" in xml
    assert "<subtitle>Volume 1: Sutrasthana</subtitle>" in xml
    assert "<doi>10.60142/waims.2026.01.charaka</doi>" in xml
    assert "<isbn>978-1-60142-001-5</isbn>" in xml
    assert "<year>2026</year>" in xml
    assert "<month>03</month>" in xml
    assert "<day>15</day>" in xml
    assert "<ORCID>https://orcid.org/0000-0002-1825-0097</ORCID>" in xml
    assert "<institution_name>WAIMS Research Institute</institution_name>" in xml

    # Check chapter
    assert '<content_item component_type="chapter" level_sequence_number="1">' in xml
    assert "<doi>10.60142/waims.2026.01.charaka.ch01</doi>" in xml
    assert "<first_page>1</first_page>" in xml
    assert "<last_page>42</last_page>" in xml


def test_deposit_client_provisional_fallback():
    # Client without credentials
    client_unauthed = CrossrefDepositClient(username="", password="", test_mode=True)
    res = client_unauthed.submit_deposit(SAMPLE_BOOK)
    assert res["status"] == "pending"
    assert res["is_provisional"] is True
    assert "Provisional DOI queued" in res["message"]
    assert res["doi"] == "10.60142/waims.2026.01.charaka"


def test_deposit_client_test_mode_success():
    client_authed = CrossrefDepositClient(username="test_user", password="secret_password", test_mode=True)
    res = client_authed.submit_deposit(SAMPLE_BOOK)
    assert res["status"] == "success"
    assert res["is_provisional"] is False
    assert "Crossref Test Gateway" in res["message"]


def test_google_scholar_compliance_all_passed():
    report = validate_google_scholar_compliance(SAMPLE_BOOK)
    assert report["is_compliant"] is True
    assert len(report["checks"]) == 4
    for c in report["checks"]:
        assert c["passed"] is True

    tags = report["generated_meta_tags"]
    assert tags["citation_title"] == SAMPLE_BOOK["title"]
    assert "Chordia, Vaibhav" in tags["citation_author"]
    assert tags["citation_doi"] == SAMPLE_BOOK["doi"]
    assert tags["citation_publication_date"] == "2026/03/15"
    assert tags["citation_pdf_url"] == SAMPLE_BOOK["pdf_download_url"]


def test_google_scholar_compliance_missing_pdf():
    book_no_pdf = dict(SAMPLE_BOOK)
    book_no_pdf["pdf_download_url"] = None
    report = validate_google_scholar_compliance(book_no_pdf)
    assert report["is_compliant"] is False
    pdf_check = next(c for c in report["checks"] if c["rule_id"] == "crawlable_pdf")
    assert pdf_check["passed"] is False


def test_google_scholar_compliance_short_abstract():
    book_short_abstract = dict(SAMPLE_BOOK)
    book_short_abstract["abstract"] = "Short summary"
    report = validate_google_scholar_compliance(book_short_abstract)
    assert report["is_compliant"] is False
    abstract_check = next(c for c in report["checks"] if c["rule_id"] == "public_abstract")
    assert abstract_check["passed"] is False


def test_fastapi_crossref_endpoints():
    # 1. POST /ai/doi/generate-xml
    resp = client.post("/ai/doi/generate-xml", json={"book": SAMPLE_BOOK})
    assert resp.status_code == 200
    data = resp.json()
    assert "xml_payload" in data
    assert "<doi_batch version=\"5.3.1\"" in data["xml_payload"]

    # 2. POST /ai/doi/deposit (provisional by default in test without env vars)
    resp = client.post("/ai/doi/deposit", json={"book": SAMPLE_BOOK, "test_mode": True})
    assert resp.status_code == 200
    deposit_data = resp.json()
    assert deposit_data["doi"] == SAMPLE_BOOK["doi"]

    # 3. POST /ai/doi/validate-scholar
    resp = client.post("/ai/doi/validate-scholar", json=SAMPLE_BOOK)
    assert resp.status_code == 200
    scholar_data = resp.json()
    assert scholar_data["is_compliant"] is True
    assert len(scholar_data["checks"]) == 4
