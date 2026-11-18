from typing import List, Dict, Any, Tuple


def compute_for_you_feed(
    catalog: List[Dict[str, Any]],
    user_signals: List[Dict[str, Any]] = None,
    user_id: str = None,
    limit: int = 6,
    include_editorial: bool = True,
    dpdp_consent: bool = True,
) -> Tuple[List[Dict[str, Any]], bool]:
    """
    Computes personalized 'For You' recommendations.
    Respects DPDP consent, provides cold-start fallback to editorial picks, and guarantees
    editorial spotlight mixing.
    """
    user_signals = user_signals or []
    valid_catalog = [b for b in catalog if b.get("status") == "published" and b.get("ai_opt_in", True)]
    editorial_books = [b for b in valid_catalog if b.get("editorial_spotlight", False)]

    effective_signals = user_signals if dpdp_consent else []
    is_cold_start = len(effective_signals) < 2

    if is_cold_start:
        cold_items = []
        for b in editorial_books[:3]:
            cold_items.append({
                "book_id": b.get("book_id"),
                "title": b.get("title"),
                "subtitle": b.get("subtitle"),
                "author_id": b.get("author_id"),
                "author_name": b.get("author_name"),
                "theme": b.get("theme"),
                "score": 0.98,
                "reason": "WAIMS Academic Editorial Spotlight",
                "rec_type": "editorial",
                "is_editorial": True,
            })

        for b in valid_catalog:
            if any(item["book_id"] == b.get("book_id") for item in cold_items):
                continue
            cold_items.append({
                "book_id": b.get("book_id"),
                "title": b.get("title"),
                "subtitle": b.get("subtitle"),
                "author_id": b.get("author_id"),
                "author_name": b.get("author_name"),
                "theme": b.get("theme"),
                "score": 0.85,
                "reason": "Trending in Academic Research",
                "rec_type": "trending",
                "is_editorial": bool(b.get("editorial_spotlight", False)),
            })
            if len(cold_items) >= limit:
                break

        return cold_items[:limit], True

    # User signals present & consented:
    theme_weights = {}
    read_book_ids = set()

    for sig in effective_signals:
        bid = sig.get("book_id")
        read_book_ids.add(bid)
        book = next((b for b in valid_catalog if b.get("book_id") == bid), None)
        if not book or not book.get("theme"):
            continue

        weight = (sig.get("reading_minutes", 0) * 0.1) + sig.get("chapters_completed", 0)
        if sig.get("liked"):
            weight += 2.0
        if sig.get("bookmarked"):
            weight += 1.0

        th = book["theme"]
        theme_weights[th] = theme_weights.get(th, 0.0) + weight

    scored_items = []
    for b in valid_catalog:
        bid = b.get("book_id")
        if bid in read_book_ids:
            continue

        th = b.get("theme")
        tw = theme_weights.get(th, 0.0) if th else 0.0
        base_score = min(0.95, 0.5 + tw * 0.05) if tw > 0 else 0.4

        scored_items.append({
            "book_id": bid,
            "title": b.get("title"),
            "subtitle": b.get("subtitle"),
            "author_id": b.get("author_id"),
            "author_name": b.get("author_name"),
            "theme": th,
            "score": round(base_score, 2),
            "reason": f"Based on your reading in {th}" if (th and tw > 0) else "Recommended for you",
            "rec_type": "for_you",
            "is_editorial": bool(b.get("editorial_spotlight", False)),
        })

    scored_items.sort(key=lambda x: x["score"], reverse=True)

    if include_editorial and editorial_books:
        unread_editorial = next((b for b in editorial_books if b.get("book_id") not in read_book_ids), None)
        if unread_editorial and not any(item["book_id"] == unread_editorial.get("book_id") for item in scored_items[:limit]):
            ed_item = {
                "book_id": unread_editorial.get("book_id"),
                "title": unread_editorial.get("title"),
                "subtitle": unread_editorial.get("subtitle"),
                "author_id": unread_editorial.get("author_id"),
                "author_name": unread_editorial.get("author_name"),
                "theme": unread_editorial.get("theme"),
                "score": 0.99,
                "reason": "WAIMS Academic Editorial Spotlight",
                "rec_type": "editorial",
                "is_editorial": True,
            }
            if len(scored_items) >= 2:
                scored_items.insert(1, ed_item)
            else:
                scored_items.insert(0, ed_item)

    return scored_items[:limit], False
