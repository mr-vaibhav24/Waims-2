from .chunker import build_contextual_header, chunk_document
from .embeddings import (
    compute_dense_embedding,
    compute_sparse_weights,
    cosine_similarity,
    sparse_lexical_similarity,
)
from .retriever import RagIndexStore, RagHybridRetriever
from .eval_benchmark import EVAL_DATASET, seed_evaluation_corpus, run_evaluation_benchmark

__all__ = [
    "build_contextual_header",
    "chunk_document",
    "compute_dense_embedding",
    "compute_sparse_weights",
    "cosine_similarity",
    "sparse_lexical_similarity",
    "RagIndexStore",
    "RagHybridRetriever",
    "EVAL_DATASET",
    "seed_evaluation_corpus",
    "run_evaluation_benchmark",
]

