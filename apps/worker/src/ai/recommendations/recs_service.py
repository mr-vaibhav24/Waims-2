from typing import List, Dict, Any, Optional
from .content_recs import compute_more_like_this, compute_co_author_recs
from .signals import compute_for_you_feed
from .ab_testing import assign_variant, ABFramework


class RecommendationsService:
    def __init__(self, catalog: Optional[List[Dict[str, Any]]] = None):
        self.catalog: Dict[str, Dict[str, Any]] = {}
        self.user_signals: Dict[str, List[Dict[str, Any]]] = {}
        self.ab_framework = ABFramework()

        if catalog:
            for b in catalog:
                self.catalog[b["book_id"]] = b

    def register_book(self, book: Dict[str, Any]):
        self.catalog[book["book_id"]] = book

    def register_user_signal(self, user_id: str, signal: Dict[str, Any]):
        if user_id not in self.user_signals:
            self.user_signals[user_id] = []
        self.user_signals[user_id].append(signal)

    def get_more_like_this(self, book_id: str, limit: int = 5) -> List[Dict[str, Any]]:
        target = self.catalog.get(book_id)
        if not target:
            return []
        return compute_more_like_this(target, list(self.catalog.values()), limit)

    def get_co_author_recs(self, book_id: str, limit: int = 5) -> List[Dict[str, Any]]:
        target = self.catalog.get(book_id)
        if not target:
            return []
        return compute_co_author_recs(target, list(self.catalog.values()), limit)

    def get_feed(
        self,
        user_id: Optional[str] = None,
        book_id: Optional[str] = None,
        limit: int = 6,
        variant: str = "auto",
        include_editorial: bool = True,
        dpdp_consent: bool = True,
    ) -> Dict[str, Any]:
        chosen_variant = (
            variant
            if variant in ("variant_A", "variant_B")
            else assign_variant(user_id or book_id)
        )

        catalog_list = list(self.catalog.values())

        if chosen_variant == "variant_A":
            # Variant A: Content / Vector priority
            if book_id and book_id in self.catalog:
                target = self.catalog[book_id]
                items = compute_more_like_this(target, catalog_list, limit)
                return {
                    "items": items,
                    "variant": "variant_A",
                    "algorithm": "content_vector_cosine_bge_m3",
                    "is_cold_start": False,
                    "total": len(items),
                }

            signals = self.user_signals.get(user_id, []) if (user_id and dpdp_consent) else []
            if signals:
                last_bid = signals[-1].get("book_id")
                last_book = self.catalog.get(last_bid)
                if last_book:
                    items = compute_more_like_this(last_book, catalog_list, limit)
                    return {
                        "items": items,
                        "variant": "variant_A",
                        "algorithm": "content_vector_last_interacted",
                        "is_cold_start": False,
                        "total": len(items),
                    }

            items, is_cold = compute_for_you_feed(
                catalog=catalog_list,
                user_signals=[],
                user_id=user_id,
                limit=limit,
                include_editorial=include_editorial,
                dpdp_consent=dpdp_consent,
            )
            return {
                "items": items,
                "variant": "variant_A",
                "algorithm": "editorial_spotlight_coldstart",
                "is_cold_start": True,
                "total": len(items),
            }
        else:
            # Variant B: Hybrid Engagement Signals priority
            signals = self.user_signals.get(user_id, []) if user_id else []
            items, is_cold = compute_for_you_feed(
                catalog=catalog_list,
                user_signals=signals,
                user_id=user_id,
                limit=limit,
                include_editorial=include_editorial,
                dpdp_consent=dpdp_consent,
            )
            return {
                "items": items,
                "variant": "variant_B",
                "algorithm": "hybrid_engagement_thematic_affinity",
                "is_cold_start": is_cold,
                "total": len(items),
            }

    def track_event(self, event: Dict[str, Any]):
        self.ab_framework.log_event(event)

    def get_admin_stats(self) -> Dict[str, Any]:
        stats = self.ab_framework.get_stats()
        for b in stats.get("top_recommended_books", []):
            book = self.catalog.get(b.get("book_id"))
            if book:
                b["title"] = book.get("title", b["book_id"])
        return stats
