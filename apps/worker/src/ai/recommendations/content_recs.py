import math
from typing import List, Dict, Any, Optional


def cosine_similarity(a: List[float], b: List[float]) -> float:
    n = min(len(a), len(b))
    if n == 0:
        return 0.0
    dot = sum(a[i] * b[i] for i in range(n))
    norm_a = math.sqrt(sum(a[i] * a[i] for i in range(n)))
    norm_b = math.sqrt(sum(b[i] * b[i] for i in range(n)))
    denom = norm_a * norm_b
    return (dot / denom) if denom > 0 else 0.0


def compute_more_like_this(
    target_book: Dict[str, Any],
    catalog: List[Dict[str, Any]],
    limit: int = 5,
) -> List[Dict[str, Any]]:
    """
    Computes 'More Like This' recommendations based on vector cosine similarity.
    Excludes unpublished works and works with ai_opt_in is False.
    """
    if target_book.get("status") != "published" or not target_book.get("ai_opt_in", True):
        return []

    target_emb = target_book.get("embedding", [])
    if not target_emb:
        return []

    target_id = target_book.get("book_id")
    target_theme = target_book.get("theme")

    candidates = [
        b for b in catalog
        if b.get("book_id") != target_id and
        b.get("status") == "published" and
        b.get("ai_opt_in", True) and
        b.get("embedding")
    ]

    scored = []
    for cand in candidates:
        sim = cosine_similarity(target_emb, cand["embedding"])
        theme_bonus = 0.05 if (target_theme and cand.get("theme") == target_theme) else 0.0
        final_score = min(1.0, max(0.0, sim + theme_bonus))
        scored.append((cand, round(final_score, 4)))

    scored.sort(key=lambda x: x[1], reverse=True)

    results = []
    for book, score in scored[:limit]:
        results.append({
            "book_id": book.get("book_id"),
            "title": book.get("title"),
            "subtitle": book.get("subtitle"),
            "author_id": book.get("author_id"),
            "author_name": book.get("author_name"),
            "theme": book.get("theme"),
            "score": score,
            "reason": f"Similar research themes to \"{target_book.get('title')}\"",
            "rec_type": "more_like_this",
            "is_editorial": bool(book.get("editorial_spotlight", False)),
        })

    return results


def compute_co_author_recs(
    target_book: Dict[str, Any],
    catalog: List[Dict[str, Any]],
    limit: int = 5,
) -> List[Dict[str, Any]]:
    """
    Computes recommendations from co-authors or authors of related works in the same subject.
    """
    if target_book.get("status") != "published" or not target_book.get("ai_opt_in", True):
        return []

    target_id = target_book.get("book_id")
    author_id = target_book.get("author_id")
    co_authors = set(target_book.get("co_author_ids") or [])

    matches = []
    for b in catalog:
        if b.get("book_id") == target_id:
            continue
        if b.get("status") != "published" or not b.get("ai_opt_in", True):
            continue

        b_author_id = b.get("author_id")
        b_co_authors = set(b.get("co_author_ids") or [])

        is_same_author = b_author_id == author_id
        is_co_author = b_author_id in co_authors
        shares_co_author = bool(b_co_authors.intersection(co_authors)) or (author_id in b_co_authors)

        if is_same_author or is_co_author or shares_co_author:
            matches.append(b)

    results = []
    for book in matches[:limit]:
        results.append({
            "book_id": book.get("book_id"),
            "title": book.get("title"),
            "subtitle": book.get("subtitle"),
            "author_id": book.get("author_id"),
            "author_name": book.get("author_name"),
            "theme": book.get("theme"),
            "score": 0.95,
            "reason": f"Also by {book.get('author_name')} and research collaborators",
            "rec_type": "co_author",
            "is_editorial": bool(book.get("editorial_spotlight", False)),
        })

    return results
