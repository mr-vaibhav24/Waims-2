import time
import re
from typing import List, Dict, Optional, Any
from .embeddings import (
    compute_dense_embedding,
    compute_sparse_weights,
    cosine_similarity,
    sparse_lexical_similarity,
)


def extract_snippet(text: str, query: str, max_len: int = 240) -> str:
    """Extracts a focused snippet around matching query terms."""
    clean = re.sub(r"\[(?:Book|पुस्तक):[^\]]+\]\s*", "", text).strip()
    query_terms = [t for t in query.lower().split() if len(t) > 2]

    best_index = -1
    for term in query_terms:
        idx = clean.lower().find(term)
        if idx != -1:
            best_index = idx
            break

    if best_index == -1:
        return clean if len(clean) <= max_len else f"{clean[:max_len]}..."

    start = max(0, best_index - 60)
    end = min(len(clean), start + max_len)
    snippet = clean[start:end].strip()

    if start > 0:
        snippet = f"...{snippet}"
    if end < len(clean):
        snippet = f"{snippet}..."
    return snippet


class RagIndexStore:
    """Storage abstraction for RAG index chunks."""

    def __init__(self):
        self.chunks: Dict[str, Dict[str, Any]] = {}

    def index_chunk(self, chunk: Dict[str, Any]) -> bool:
        """
        Adds or updates a chunk in the index.
        STRICT OPT-IN RULE: Works with ai_opt_in = False are rejected immediately.
        """
        if not chunk.get("ai_opt_in", True):
            chunk_id = chunk.get("id")
            if chunk_id in self.chunks:
                del self.chunks[chunk_id]
            return False

        full_text = chunk.get("full_text") or chunk.get("content", "")
        if "embedding" not in chunk or not chunk["embedding"]:
            chunk["embedding"] = compute_dense_embedding(full_text)
        if "sparse_weights" not in chunk or not chunk["sparse_weights"]:
            chunk["sparse_weights"] = compute_sparse_weights(full_text)

        self.chunks[chunk["id"]] = chunk
        return True

    def bulk_index_chunks(self, chunks: List[Dict[str, Any]]) -> int:
        indexed = 0
        for c in chunks:
            if self.index_chunk(c):
                indexed += 1
        return indexed

    def delete_by_book_id(self, book_id: str) -> int:
        deleted = 0
        to_remove = [cid for cid, c in self.chunks.items() if c.get("book_id") == book_id]
        for cid in to_remove:
            del self.chunks[cid]
            deleted += 1
        return deleted

    def get(self, chunk_id: str) -> Optional[Dict[str, Any]]:
        return self.chunks.get(chunk_id)

    def get_all(self) -> List[Dict[str, Any]]:
        return list(self.chunks.values())

    def count(self) -> int:
        return len(self.chunks)

    def clear(self) -> None:
        self.chunks.clear()


class RagHybridRetriever:
    """Hybrid RAG Retriever with Reciprocal Rank Fusion (RRF k=60)."""

    def __init__(self, store: Optional[RagIndexStore] = None):
        self.store = store or RagIndexStore()

    def get_store(self) -> RagIndexStore:
        return self.store

    def retrieve(
        self,
        query: str,
        language: Optional[str] = None,
        book_ids: Optional[List[str]] = None,
        author_ids: Optional[List[str]] = None,
        is_member: bool = False,
        access_level: str = "all",
        limit: int = 5,
        min_score: float = 0.005,
        rrf_k: int = 60,
        dense_weight: float = 0.5,
        sparse_weight: float = 0.5,
    ) -> Dict[str, Any]:
        start_time = time.time()
        all_chunks = self.store.get_all()

        # 1. Hard filters: opt-in, book/author IDs, language, and OWASP A01 paywall access
        candidates = []
        for c in all_chunks:
            # Opt-in filter: opted-out works must NEVER be returned
            if not c.get("ai_opt_in", True):
                continue

            # Book ID filter
            if book_ids and c.get("book_id") not in book_ids:
                continue

            # Author ID filter
            if author_ids and c.get("author_id") not in author_ids:
                continue

            # Language filter
            if language and c.get("language") != language:
                continue

            # OWASP A01 Access Control:
            # Paid content requires verified member status
            chunk_access = c.get("access_level", "free")
            if chunk_access == "paid":
                if not is_member:
                    continue
                if access_level == "free":
                    continue

            if access_level == "paid" and chunk_access != "paid":
                continue

            candidates.append(c)

        if not candidates:
            return {
                "query": query,
                "citations": [],
                "total_matches": 0,
                "processing_time_ms": round((time.time() - start_time) * 1000, 2),
                "is_member": is_member,
            }

        # 2. Dense semantic similarity
        query_dense_vec = compute_dense_embedding(query)
        dense_scores = []
        for c in candidates:
            sim = cosine_similarity(query_dense_vec, c.get("embedding", []))
            dense_scores.append({"chunk": c, "score": sim})

        dense_scores.sort(key=lambda x: x["score"], reverse=True)
        dense_rank_map = {item["chunk"]["id"]: idx + 1 for idx, item in enumerate(dense_scores)}

        # 3. Sparse lexical similarity
        query_sparse_weights = compute_sparse_weights(query)
        sparse_scores = []
        for c in candidates:
            sim = sparse_lexical_similarity(query_sparse_weights, c.get("sparse_weights", {}))
            sparse_scores.append({"chunk": c, "score": sim})

        sparse_scores.sort(key=lambda x: x["score"], reverse=True)
        sparse_rank_map = {item["chunk"]["id"]: idx + 1 for idx, item in enumerate(sparse_scores)}

        # 4. Reciprocal Rank Fusion (RRF k=60)
        # RRF(c) = (dense_weight / (k + dense_rank)) + (sparse_weight / (k + sparse_rank))
        fused = []
        total_candidates = len(candidates)
        for c in candidates:
            cid = c["id"]
            d_rank = dense_rank_map.get(cid, total_candidates)
            s_rank = sparse_rank_map.get(cid, total_candidates)

            rrf_dense = dense_weight / (rrf_k + d_rank)
            rrf_sparse = sparse_weight / (rrf_k + s_rank)
            rrf_score = rrf_dense + rrf_sparse

            fused.append({
                "chunk": c,
                "score": rrf_score,
                "dense_rank": d_rank,
                "sparse_rank": s_rank,
            })

        fused.sort(key=lambda x: x["score"], reverse=True)

        # 5. Extract citations
        filtered = [r for r in fused if r["score"] >= min_score]
        top_results = filtered[:limit]

        citations = []
        for r in top_results:
            c = r["chunk"]
            snippet = extract_snippet(c.get("content", ""), query)
            citations.append({
                "chunk_id": c["id"],
                "book_id": c["book_id"],
                "book_title": c["book_title"],
                "chapter_id": c.get("chapter_id"),
                "chapter_title": c.get("chapter_title"),
                "author_name": c["author_name"],
                "page_number": c.get("page_number"),
                "section_title": c.get("section_title"),
                "snippet": snippet,
                "score": round(r["score"], 5),
                "dense_rank": r["dense_rank"],
                "sparse_rank": r["sparse_rank"],
                "access_level": c.get("access_level", "free"),
            })

        return {
            "query": query,
            "citations": citations,
            "total_matches": len(filtered),
            "processing_time_ms": round((time.time() - start_time) * 1000, 2),
            "is_member": is_member,
        }

