import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.rag import (
    build_contextual_header,
    chunk_document,
    compute_dense_embedding,
    compute_sparse_weights,
    cosine_similarity,
    RagIndexStore,
    RagHybridRetriever,
    seed_evaluation_corpus,
    run_evaluation_benchmark,
    EVAL_DATASET,
)

client = TestClient(app)


def test_contextual_header_generation():
    en_header = build_contextual_header(
        book_title="Astrophysics of Black Holes",
        author_name="Dr. S. Chandrasekhar",
        chapter_number=3,
        chapter_title="Event Horizon",
        section_title="Singularity",
        language="en",
    )
    assert '[Book: "Astrophysics of Black Holes"' in en_header
    assert "Chapter 3: Event Horizon" in en_header
    assert "Author: Dr. S. Chandrasekhar" in en_header
    assert 'Section: "Singularity"' in en_header

    hi_header = build_contextual_header(
        book_title="वैदिक खगोलशास्त्र",
        author_name="आचार्य शर्मा",
        chapter_number=1,
        chapter_title="ग्रहण चक्र",
        section_title="सूर्य सिद्धांत",
        language="hi",
    )
    assert '[पुस्तक: "वैदिक खगोलशास्त्र"' in hi_header
    assert "अध्याय 1: ग्रहण चक्र" in hi_header
    assert "लेखक: आचार्य शर्मा" in hi_header


def test_chunk_document_boundaries():
    text = (
        "## भूमिका\n"
        "वैदिक गणित के 16 सूत्र तीव्र गति से गणना करने में सक्षम हैं।\n"
        "यह प्राचीन भारतीय गणितीय परंपरा का अद्भुत उपहार है।\n\n"
        "## मुख्य सूत्र\n"
        "एकाधिकेन पूर्वेण सूत्र द्वारा किसी संख्या के वर्ग की गणना सरल हो जाती है।\n"
        "ऊर्ध्वतिर्यग्भ्याम् सूत्र से गुणनफल शीघ्र प्राप्त होता है।"
    )

    chunks = chunk_document(
        entity_id="ent-01",
        book_id="book-01",
        book_title="वैदिक गणित",
        author_id="auth-01",
        author_name="भारती कृष्ण तीर्थ",
        content=text,
        language="hi",
    )

    assert len(chunks) >= 1
    first_chunk = chunks[0]
    assert first_chunk["context_header"] is not None
    assert first_chunk["full_text"].startswith(first_chunk["context_header"])
    assert first_chunk["language"] == "hi"
    assert first_chunk["ai_opt_in"] is True


def test_bge_m3_dense_and_sparse_embeddings():
    text1 = "Quantum computing algorithms using qubits and superposition."
    text2 = "Quantum information processing with entanglement and qubits."
    text3 = "Traditional recipes for brewing herbal green tea."

    v1 = compute_dense_embedding(text1, 1024)
    v2 = compute_dense_embedding(text2, 1024)
    v3 = compute_dense_embedding(text3, 1024)

    assert len(v1) == 1024
    norm_sq = sum(x * x for x in v1)
    assert abs(norm_sq - 1.0) < 1e-4

    sim12 = cosine_similarity(v1, v2)
    sim13 = cosine_similarity(v1, v3)
    assert sim12 > sim13

    sparse_en = compute_sparse_weights(text1)
    assert sparse_en.get("quantum", 0) > 0
    assert sparse_en.get("qubits", 0) > 0

    sparse_hi = compute_sparse_weights("वैदिक खगोलशास्त्र और सूर्य ग्रहण")
    assert sparse_hi.get("खगोलशास्त्र", 0) > 0
    assert sparse_hi.get("ग्रहण", 0) > 0


def test_hybrid_retrieval_rrf():
    store = RagIndexStore()
    retriever = RagHybridRetriever(store)

    c1 = {
        "id": "c-01",
        "entity_type": "chapter",
        "entity_id": "e-01",
        "book_id": "b-01",
        "book_title": "UPI Architecture",
        "chapter_id": "ch-01",
        "chapter_title": "Security",
        "author_id": "a-01",
        "author_name": "N. Murthy",
        "language": "en",
        "chunk_index": 0,
        "content": "Unified Payments Interface uses hardware security module encryption and dual-factor MPIN for instant banking.",
        "full_text": "[Book: UPI Architecture]\nUnified Payments Interface uses hardware security module encryption and dual-factor MPIN for instant banking.",
        "access_level": "free",
        "ai_opt_in": True,
    }
    c2 = {
        "id": "c-02",
        "entity_type": "chapter",
        "entity_id": "e-02",
        "book_id": "b-02",
        "book_title": "Himalayan Ecology",
        "chapter_id": "ch-02",
        "chapter_title": "Flora",
        "author_id": "a-02",
        "author_name": "Dr. Chettri",
        "language": "en",
        "chunk_index": 0,
        "content": "Red pandas and snow leopards inhabit the high montane forests of the Eastern Himalayas.",
        "full_text": "[Book: Himalayan Ecology]\nRed pandas and snow leopards inhabit the high montane forests of the Eastern Himalayas.",
        "access_level": "free",
        "ai_opt_in": True,
    }

    store.bulk_index_chunks([c1, c2])

    res = retriever.retrieve(query="UPI instant banking hardware security MPIN", limit=5)
    assert len(res["citations"]) > 0
    assert res["citations"][0]["book_id"] == "b-01"
    assert res["citations"][0]["book_title"] == "UPI Architecture"
    assert res["citations"][0]["score"] > 0


def test_author_opt_in_policy():
    store = RagIndexStore()
    retriever = RagHybridRetriever(store)

    opted_out_chunk = {
        "id": "c-opt-out",
        "entity_type": "chapter",
        "entity_id": "e-opt",
        "book_id": "b-opt",
        "book_title": "Opted Out Book",
        "author_id": "a-opt",
        "author_name": "Author X",
        "language": "en",
        "chunk_index": 0,
        "content": "This text must never be indexed by AI.",
        "full_text": "[Book: Opted Out Book]\nThis text must never be indexed by AI.",
        "access_level": "free",
        "ai_opt_in": False,
    }

    indexed = store.index_chunk(opted_out_chunk)
    assert indexed is False
    assert store.count() == 0

    res = retriever.retrieve(query="This text must never be indexed")
    assert len(res["citations"]) == 0


def test_paywall_access_control():
    store = RagIndexStore()
    retriever = RagHybridRetriever(store)

    paid_chunk = {
        "id": "c-paid",
        "entity_type": "chapter",
        "entity_id": "e-paid",
        "book_id": "b-paid",
        "book_title": "Paid Research Monographs",
        "author_id": "a-paid",
        "author_name": "Scholar Y",
        "language": "en",
        "chunk_index": 0,
        "content": "Proprietary advanced clinical methods available to paid subscribers only.",
        "full_text": "[Book: Paid Research Monographs]\nProprietary advanced clinical methods available to paid subscribers only.",
        "access_level": "paid",
        "ai_opt_in": True,
    }

    store.index_chunk(paid_chunk)

    # 1. Non-member query (is_member=False) -> MUST BE EMPTY
    res_non_member = retriever.retrieve(query="Proprietary advanced clinical methods", is_member=False)
    assert len(res_non_member["citations"]) == 0

    # 2. Member query (is_member=True) -> ALLOWED
    res_member = retriever.retrieve(query="Proprietary advanced clinical methods", is_member=True)
    assert len(res_member["citations"]) == 1
    assert res_member["citations"][0]["book_id"] == "b-paid"


def test_eval_benchmark_recall_at_5():
    retriever = RagHybridRetriever(RagIndexStore())
    chunks_count = seed_evaluation_corpus(retriever)
    assert chunks_count >= 25
    assert len(EVAL_DATASET) == 50

    report = run_evaluation_benchmark(retriever, EVAL_DATASET)
    print(f"\n[Worker RAG Benchmark] Recall@1: {report['recall_at_1'] * 100:.1f}%")
    print(f"[Worker RAG Benchmark] Recall@3: {report['recall_at_3'] * 100:.1f}%")
    print(f"[Worker RAG Benchmark] Recall@5: {report['recall_at_5'] * 100:.1f}%")
    print(f"[Worker RAG Benchmark] MRR: {report['mrr']}")

    assert report["recall_at_5"] >= 0.8
    assert report["passed"] is True


def test_rag_api_endpoints():
    # 1. POST /ai/rag/chunk
    chunk_resp = client.post("/ai/rag/chunk", json={
        "entity_id": "e-10",
        "book_id": "b-10",
        "book_title": "Modern Astrophysics",
        "author_id": "a-10",
        "author_name": "Dr. Raman",
        "content": "Gravitational wave detection using laser interferometry at LIGO observes binary black hole mergers.",
        "language": "en",
    })
    assert chunk_resp.status_code == 200
    data = chunk_resp.json()
    assert data["total"] >= 1
    chunk = data["chunks"][0]

    # 2. POST /ai/rag/embed
    embed_resp = client.post("/ai/rag/embed", json={"text": "Laser interferometry black hole mergers"})
    assert embed_resp.status_code == 200
    embed_data = embed_resp.json()
    assert embed_data["dimension"] == 1024
    assert len(embed_data["embedding"]) == 1024

    # 3. POST /ai/rag/index
    index_resp = client.post("/ai/rag/index", json={"chunks": [chunk]})
    assert index_resp.status_code == 200
    assert index_resp.json()["indexed"] == 1

    # 4. POST /ai/rag/retrieve
    ret_resp = client.post("/ai/rag/retrieve", json={
        "query": "Gravitational waves binary black hole mergers",
        "limit": 3,
    })
    assert ret_resp.status_code == 200
    ret_data = ret_resp.json()
    assert len(ret_data["citations"]) > 0
    assert ret_data["citations"][0]["book_id"] == "b-10"

    # 5. POST /ai/rag/eval
    eval_resp = client.post("/ai/rag/eval")
    assert eval_resp.status_code == 200
    eval_data = eval_resp.json()
    assert eval_data["total_queries"] == 50
    assert eval_data["recall_at_5"] >= 0.8
    assert eval_data["passed"] is True

