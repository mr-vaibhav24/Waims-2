import io
import zipfile
import base64
import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.importers import DocxParser, PdfParser, PasteParser

client = TestClient(app)


def create_sample_docx_bytes(include_macro: bool = False) -> bytes:
    """Helper to synthesize a valid in-memory .docx zip package with OpenXML XML structure"""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        doc_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
            <w:body>
                <w:p>
                    <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
                    <w:r><w:t>Chapter 1: Theoretical Foundations</w:t></w:r>
                </w:p>
                <w:p>
                    <w:r><w:t>This manuscript discusses advanced physics and computational algorithms.</w:t></w:r>
                </w:p>
                <w:p>
                    <w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr>
                    <w:r><w:t>Key postulate 1: Conservation of Energy</w:t></w:r>
                </w:p>
                <w:tbl>
                    <w:tr>
                        <w:tc><w:p><w:r><w:t>Variable</w:t></w:r></w:p></w:tc>
                        <w:tc><w:p><w:r><w:t>Unit</w:t></w:r></w:p></w:tc>
                    </w:tr>
                    <w:tr>
                        <w:tc><w:p><w:r><w:t>Velocity</w:t></w:r></w:p></w:tc>
                        <w:tc><w:p><w:r><w:t>m/s</w:t></w:r></w:p></w:tc>
                    </w:tr>
                </w:tbl>
            </w:body>
        </w:document>
        """
        zf.writestr("word/document.xml", doc_xml)
        if include_macro:
            zf.writestr("word/vbaProject.bin", b"DUMMY_MACRO_BYTES")

    return buf.getvalue()


def test_docx_parser_extracts_headings_and_tables():
    parser = DocxParser()
    raw_docx = create_sample_docx_bytes(include_macro=False)

    report = parser.parse_docx_bytes(raw_docx, "thesis_draft.docx")

    assert report["format"] == "docx"
    assert report["originalFileName"] == "thesis_draft.docx"
    assert report["elementsCount"]["heading"] == 1
    assert report["elementsCount"]["paragraph"] >= 1
    assert report["elementsCount"]["list_item"] == 1
    assert report["elementsCount"]["table"] == 1

    heading = next(e for e in report["elements"] if e["type"] == "heading")
    assert heading["level"] == 1
    assert "Theoretical Foundations" in heading["text"]

    table = next(e for e in report["elements"] if e["type"] == "table")
    assert table["metadata"]["rowCount"] == 2
    assert report["fidelityScorePct"] == 100.0


def test_docx_parser_detects_and_strips_vba_macros():
    parser = DocxParser()
    macro_docx = create_sample_docx_bytes(include_macro=True)

    report = parser.parse_docx_bytes(macro_docx, "macro_infected.docm")

    assert len(report["warnings"]) >= 1
    macro_warning = next(w for w in report["warnings"] if w["code"] == "vba_macro_detected")
    assert macro_warning["severity"] == "dropped"
    assert report["fidelityScorePct"] < 100.0


def test_pdf_parser_removes_running_headers_and_unwraps():
    parser = PdfParser()
    raw_pdf_text = (
        "WAIMS Publishing Portal\n"
        "Chapter 1: Quantum Chemistry\n"
        "Page 1 of 42\n"
        "\n"
        "Modern computational techniques allow accurate simu-\n"
        "lation of molecular orbitals.\n"
        "\n"
        "- Postulate A: Born-Oppenheimer approximation\n"
        "- Postulate B: Pauli exclusion principle\n"
        "\n"
        "42\n"
    )

    report = parser.parse_pdf_text(raw_pdf_text, "chemistry.pdf", file_size_bytes=1024)

    assert report["format"] == "pdf"
    assert report["elementsCount"]["heading"] == 1
    assert report["elementsCount"]["list_item"] == 2

    # Verify running headers and page numbers were stripped
    element_texts = [e["text"] for e in report["elements"]]
    assert not any("WAIMS Publishing Portal" in t for t in element_texts)
    assert not any("Page 1 of 42" in t for t in element_texts)

    # Verify hyphen continuation unwrapping
    para = next(e for e in report["elements"] if e["type"] == "paragraph")
    assert "simulation of molecular orbitals" in para["text"]


def test_paste_parser_sanitizes_xss_and_extracts_markdown():
    parser = PasteParser()
    malicious_paste = (
        "# Introduction to Distributed Systems\n\n"
        "<script>alert('xss');</script><p onclick=\"steal()\">Consensus protocols ensure agreement.</p>\n\n"
        "## Paxos vs Raft\n\n"
        "- Leader election\n"
        "- Log replication\n\n"
        "$$S = \\sum_{i=1}^n x_i$$"
    )

    report = parser.parse_paste(malicious_paste, is_html=True)

    assert report["format"] == "paste"
    assert len(report["warnings"]) >= 1
    assert report["warnings"][0]["code"] == "xss_script_stripped"

    # Ensure script was stripped
    assert not any("alert('xss')" in e["text"] for e in report["elements"])

    # Ensure elements parsed
    assert report["elementsCount"]["heading"] == 2
    assert report["elementsCount"]["list_item"] == 2
    assert report["elementsCount"]["equation"] == 1


def test_importer_http_endpoints():
    # 1. Test paste endpoint
    paste_res = client.post("/importers/paste", json={
        "content": "# Research Title\n\nMethodology and experimental design.",
        "isHtml": False
    })
    assert paste_res.status_code == 200
    pdata = paste_res.json()
    assert pdata["elementsCount"]["heading"] == 1
    assert pdata["wordCount"] > 0

    # 2. Test docx endpoint
    raw_docx = create_sample_docx_bytes(include_macro=False)
    b64 = base64.b64encode(raw_docx).decode("utf-8")
    docx_res = client.post("/importers/docx", json={
        "fileName": "test_upload.docx",
        "base64Content": b64
    })
    assert docx_res.status_code == 200
    ddata = docx_res.json()
    assert ddata["elementsCount"]["table"] == 1

    # 3. Test pdf endpoint
    pdf_res = client.post("/importers/pdf", json={
        "fileName": "paper.pdf",
        "textContent": "Chapter 2: Literature Review\n\nExtensive research has explored graph theory."
    })
    assert pdf_res.status_code == 200
    assert pdf_res.json()["elementsCount"]["heading"] == 1
