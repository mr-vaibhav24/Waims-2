import math
import hashlib
from typing import List, Tuple, Dict

def hash_token_vector(token: str, dim: int = 64) -> List[float]:
    """Generates a reproducible pseudo-random vector for a token based on its SHA-256 hash."""
    h = hashlib.sha256(token.lower().encode("utf-8")).digest()
    vec = []
    for i in range(dim):
        byte_val = h[i % len(h)]
        val = (byte_val / 127.5) - 1.0  # normalize to [-1, 1]
        vec.append(val)
    return vec

def embed_text(text: str, dim: int = 64) -> List[float]:
    """
    Computes a normalized dense vector embedding for a piece of text (simulating BGE-M3 embeddings).
    """
    words = [w.strip() for w in text.split() if w.strip()]
    if not words:
        return [0.0] * dim
        
    accum = [0.0] * dim
    for w in words:
        v = hash_token_vector(w, dim)
        for i in range(dim):
            accum[i] += v[i]
            
    # Normalize to unit length
    magnitude = math.sqrt(sum(x * x for x in accum))
    if magnitude > 1e-9:
        accum = [x / magnitude for x in accum]
        
    return accum

def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Computes cosine similarity between two unit vectors."""
    if len(v1) != len(v2) or not v1:
        return 0.0
    dot = sum(a * b for a, b in zip(v1, v2))
    return max(0.0, min(1.0, dot))

class EmbeddingCorpusIndex:
    """Stores chunk-level dense embeddings for paraphrase similarity detection."""
    def __init__(self, threshold: float = 0.82):
        self.chunks: List[Dict] = []
        self.threshold = threshold
        
    def add_document_chunks(self, doc_id: str, title: str, chunks: List[Tuple[str, int, int]]):
        """
        chunks: list of (chunk_text, start_offset, end_offset)
        """
        for text, start, end in chunks:
            if len(text.strip()) > 30: # only embed meaningful sentences
                emb = embed_text(text)
                self.chunks.append({
                    "doc_id": doc_id,
                    "title": title,
                    "text": text,
                    "start": start,
                    "end": end,
                    "vector": emb
                })
                
    def query_chunk(self, query_text: str) -> List[Dict]:
        """Queries for similar semantic chunks exceeding threshold."""
        query_vec = embed_text(query_text)
        results = []
        for c in self.chunks:
            sim = cosine_similarity(query_vec, c["vector"])
            if sim >= self.threshold:
                results.append({
                    "doc_id": c["doc_id"],
                    "title": c["title"],
                    "source_text": c["text"],
                    "source_start": c["start"],
                    "source_end": c["end"],
                    "similarity": round(sim, 3)
                })
        return sorted(results, key=lambda x: x["similarity"], reverse=True)
