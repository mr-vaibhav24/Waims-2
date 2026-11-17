import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.similarity import winnow, SimilarityEngine

client = TestClient(app)

DOC_CORPUS_1 = (
    "Quantum computing leverages the principles of superposition and entanglement "
    "to perform complex mathematical operations exponentially faster than classical computers. "
    "In particular, Shor's algorithm demonstrates polynomial time integer factorization, "
    "which fundamentally disrupts RSA cryptography."
)

PLANTED_PLAGIARISM_QUERY = (
    "In this paper we explore modern encryption vulnerabilities. "
    "Quantum computing leverages the principles of superposition and entanglement "
    "to perform complex mathematical operations exponentially faster than classical computers. "
    "We conclude with post-quantum security measures."
)

PARAPHRASE_QUERY = (
    "Quantum computers exploit quantum superposition and quantum entanglement "
    "to carry out calculations substantially quicker than standard classical processors."
)

PROPERLY_CITED_QUERY = (
    "As demonstrated in foundational literature [1], quantum algorithms provide "
    "novel pathways for scientific simulation (Smith et al., 2022)."
)

def test_winnowing_fingerprint_generation():
    fps = winnow(DOC_CORPUS_1, k=15, w=8)
    assert len(fps) > 0
    for fp in fps:
        assert isinstance(fp.hash_val, int)
        assert fp.offset >= 0
        assert fp.length > 0

def test_planted_plagiarism_detection():
    engine = SimilarityEngine(kgram_size=15, window_size=8)
    engine.index_document(
        doc_id="pub_quantum_101",
        title="Foundations of Quantum Algorithms",
        text=DOC_CORPUS_1,
        author="Dr. Alan Turing"
    )

    report = engine.check_document(
        doc_id="query_doc_01",
        title="Modern Cryptographic Challenges",
        text=PLANTED_PLAGIARISM_QUERY,
        min_span_chars=25
    )

    assert report["overallSimilarityPct"] > 30.0
    assert len(report["matchedPassages"]) >= 1
    exact_matches = [p for p in report["matchedPassages"] if p["matchType"] == "exact"]
    assert len(exact_matches) >= 1
    assert "superposition" in exact_matches[0]["matchedText"]
    assert report["sources"][0]["sourceId"] == "pub_quantum_101"

def test_citation_masking():
    engine = SimilarityEngine(kgram_size=15, window_size=8)
    engine.index_document(
        doc_id="pub_quantum_101",
        title="Foundations of Quantum Algorithms",
        text=DOC_CORPUS_1
    )

    report = engine.check_document(
        doc_id="query_cited_01",
        title="Legitimate Academic Review",
        text=PROPERLY_CITED_QUERY
    )

    # Properly cited text with masked references should be clean
    assert report["severity"] == "clean"
    assert report["overallSimilarityPct"] < 15.0

def test_similarity_http_endpoints():
    # 1. Index document
    idx_res = client.post("/similarity/index", json={
        "documentId": "http_doc_source",
        "title": "Autonomous Agent Protocols",
        "text": DOC_CORPUS_1,
        "author": "Antigravity Research Group"
    })
    assert idx_res.status_code == 200
    assert idx_res.json()["status"] == "indexed"

    # 2. Check document
    check_res = client.post("/similarity/check", json={
        "documentId": "http_query_doc",
        "title": "Plagiarized Sample",
        "text": PLANTED_PLAGIARISM_QUERY
    })
    assert check_res.status_code == 200
    data = check_res.json()
    assert "overallSimilarityPct" in data
    assert "matchedPassages" in data
    assert data["severity"] in ["low", "moderate", "high"]
