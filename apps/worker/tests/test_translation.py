import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.translation.masker import LaTeXFormulaMasker
from src.ai.translation.translator import TranslationEngine


client = TestClient(app)


def test_latex_formula_masking_and_unmasking():
    masker = LaTeXFormulaMasker()
    text = (
        "In this study, the energy-momentum relation is given by $E^2 = (pc)^2 + (m_0 c^2)^2$. "
        "Furthermore, we solve the Gaussian integral: "
        "$$\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}$$ "
        "as referenced in [1] and [Dirac, 1928]."
    )

    masked_text, blocks = masker.mask(text)

    # Must find at least 4 protected blocks (inline math, display math, two citations)
    assert len(blocks) >= 4
    assert "$E^2 = (pc)^2 + (m_0 c^2)^2$" not in masked_text
    assert "__WAIMS_PROT_" in masked_text

    # Unmasking must restore the exact original string
    unmasked = masker.unmask(masked_text, blocks)
    assert unmasked == text


def test_block_equation_and_code_masking():
    masker = LaTeXFormulaMasker()
    text = (
        "Consider the system of equations:\n"
        "\\begin{equation}\n"
        "\\nabla \\times \\mathbf{B} = \\mu_0 \\mathbf{J} + \\mu_0 \\epsilon_0 \\frac{\\partial \\mathbf{E}}{\\partial t}\n"
        "\\end{equation}\n"
        "Implemented in code as:\n"
        "```python\n"
        "def compute_curl(field):\n"
        "    return curl(field)\n"
        "```"
    )

    masked_text, blocks = masker.mask(text)
    assert len(blocks) == 2
    assert "\\begin{equation}" not in masked_text
    assert "```python" not in masked_text

    restored = masker.unmask(masked_text, blocks)
    assert restored == text


def test_translation_engine_preserves_latex():
    engine = TranslationEngine()
    sample = (
        "Abstract\n\n"
        "This study investigates quantum mechanics where $H\\psi = E\\psi$. "
        "It can be concluded that the theorem holds as shown in [1]."
    )

    job = engine.process_document(
        job_id="test-job-001",
        parent_book_id="book-100",
        title="Quantum Mechanics in Hindi",
        content=sample,
        source_lang="en",
        target_lang="hi"
    )

    assert job.total_segments == 2
    assert job.status == "review_required"
    assert job.segments[0].original_text == "Abstract"
    assert "सारांश" in job.segments[0].translated_text

    seg2 = job.segments[1]
    assert "$H\\psi = E\\psi$" in seg2.translated_text
    assert "[1]" in seg2.translated_text
    assert "निष्कर्ष" in seg2.translated_text or "यह अध्ययन जांच करता है" in seg2.translated_text


def test_translation_api_endpoints():
    # 1. Mask endpoint
    mask_res = client.post("/translation/mask", json={
        "text": "The mass equation is $m = \\frac{m_0}{\\sqrt{1 - v^2/c^2}}$."
    })
    assert mask_res.status_code == 200
    data = mask_res.json()
    assert data["count"] >= 1
    assert "__WAIMS_PROT_0__" in data["maskedText"]

    # 2. Unmask endpoint
    unmask_res = client.post("/translation/unmask", json={
        "text": data["maskedText"],
        "protectedBlocks": data["protectedBlocks"]
    })
    assert unmask_res.status_code == 200
    assert "m = \\frac{m_0}{\\sqrt{1 - v^2/c^2}}" in unmask_res.json()["unmaskedText"]

    # 3. Process endpoint
    proc_res = client.post("/translation/process", json={
        "jobId": "job-abc-123",
        "parentBookId": "book-xyz-789",
        "title": "Machine Learning Fundamentals",
        "content": "Introduction\n\nThe loss function is $L(\\theta)$.\n\nConclusion",
        "sourceLanguage": "en",
        "targetLanguage": "hi"
    })
    assert proc_res.status_code == 200
    proc_data = proc_res.json()
    assert proc_data["total_segments"] == 3
    assert proc_data["status"] == "review_required"
    assert "प्रस्तावना" in proc_data["segments"][0]["translated_text"]
    assert "$L(\\theta)$" in proc_data["segments"][1]["translated_text"]
    assert "निष्कर्ष" in proc_data["segments"][2]["translated_text"]
