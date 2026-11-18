from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any
from ..ai.rag import (
    chunk_document,
    compute_dense_embedding,
    compute_sparse_weights,
    RagHybridRetriever,
    RagIndexStore,
    seed_evaluation_corpus,
    run_evaluation_benchmark,
)

router = APIRouter(prefix="/ai/rag", tags=["rag"])

# Shared singleton retriever for worker process
_shared_store = RagIndexStore()
_shared_retriever = RagHybridRetriever(_shared_store)


class ChunkRequest(BaseModel):
    entity_id: str
    book_id: str
    book_title: str
    author_id: str
    author_name: str
    content: str
    entity_type: str = "chapter"
    chapter_id: Optional[str] = None
    chapter_number: Optional[int] = None
    chapter_title: Optional[str] = None
    section_title: Optional[str] = None
    language: str = "en"
    access_level: str = "free"
    ai_opt_in: bool = True
    start_page: int = 1
    max_words_per_chunk: int = 350
    overlap_words: int = 50


class EmbedRequest(BaseModel):
    text: str
    dim: int = 1024


class IndexRequest(BaseModel):
    chunks: List[Dict[str, Any]]


class RetrieveRequest(BaseModel):
    query: str
    language: Optional[str] = None
    book_ids: Optional[List[str]] = None
    author_ids: Optional[List[str]] = None
    is_member: bool = False
    access_level: str = "all"
    limit: int = 5
    min_score: float = 0.005
    rrf_k: int = 60
    dense_weight: float = 0.5
    sparse_weight: float = 0.5


@router.post("/chunk")
def chunk_text_endpoint(req: ChunkRequest):
    """Generates contextual chunks for document embedding."""
    try:
        chunks = chunk_document(
            entity_id=req.entity_id,
            book_id=req.book_id,
            book_title=req.book_title,
            author_id=req.author_id,
            author_name=req.author_name,
            content=req.content,
            entity_type=req.entity_type,
            chapter_id=req.chapter_id,
            chapter_number=req.chapter_number,
            chapter_title=req.chapter_title,
            section_title=req.section_title,
            language=req.language,
            access_level=req.access_level,
            ai_opt_in=req.ai_opt_in,
            start_page=req.start_page,
            max_words_per_chunk=req.max_words_per_chunk,
            overlap_words=req.overlap_words,
        )
        return {"chunks": chunks, "total": len(chunks)}
    except Exception:
        raise HTTPException(status_code=500, detail="Chunking operation failed")


@router.post("/embed")
def embed_text_endpoint(req: EmbedRequest):
    """Computes dense embedding vector and sparse lexical weights."""
    try:
        dense = compute_dense_embedding(req.text, req.dim)
        sparse = compute_sparse_weights(req.text)
        return {
            "embedding": dense,
            "dimension": len(dense),
            "sparse_weights": sparse,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Embedding computation failed")


@router.post("/index")
def index_chunks_endpoint(req: IndexRequest):
    """Indexes chunks into the hybrid RAG store."""
    try:
        indexed = _shared_store.bulk_index_chunks(req.chunks)
        return {"indexed": indexed, "total_in_index": _shared_store.count()}
    except Exception:
        raise HTTPException(status_code=500, detail="Indexing operation failed")


@router.post("/retrieve")
def retrieve_endpoint(req: RetrieveRequest):
    """Performs hybrid vector + BM25 reciprocal rank fusion retrieval."""
    try:
        result = _shared_retriever.retrieve(
            query=req.query,
            language=req.language,
            book_ids=req.book_ids,
            author_ids=req.author_ids,
            is_member=req.is_member,
            access_level=req.access_level,
            limit=req.limit,
            min_score=req.min_score,
            rrf_k=req.rrf_k,
            dense_weight=req.dense_weight,
            sparse_weight=req.sparse_weight,
        )
        return result
    except Exception:
        raise HTTPException(status_code=500, detail="Retrieval operation failed")


@router.post("/eval")
def run_eval_endpoint():
    """Runs the 50-pair bilingual evaluation benchmark."""
    try:
        # Create fresh retriever with seeded corpus
        eval_retriever = RagHybridRetriever(RagIndexStore())
        seed_evaluation_corpus(eval_retriever)
        report = run_evaluation_benchmark(eval_retriever)
        return report
    except Exception:
        raise HTTPException(status_code=500, detail="Evaluation benchmark failed")

