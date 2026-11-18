import hashlib
from typing import Dict, Any, List


def assign_variant(user_id_or_session: str = None) -> str:
    """Deterministically hashes user ID or session into variant_A or variant_B."""
    if not user_id_or_session:
        import random
        return "variant_A" if random.random() < 0.5 else "variant_B"

    h = hashlib.sha256(user_id_or_session.encode("utf-8")).hexdigest()
    num = int(h[:8], 16)
    return "variant_A" if num % 2 == 0 else "variant_B"


class ABFramework:
    def __init__(self):
        self.events: List[Dict[str, Any]] = []

    def log_event(self, event: Dict[str, Any]):
        self.events.append(event)

    def get_stats(self) -> Dict[str, Any]:
        imp_a = 0
        clk_a = 0
        imp_b = 0
        clk_b = 0
        book_clicks = {}

        for ev in self.events:
            v = ev.get("variant")
            et = ev.get("event_type")
            bid = ev.get("book_id")

            if v == "variant_A":
                if et == "impression":
                    imp_a += 1
                elif et == "click":
                    clk_a += 1
            elif v == "variant_B":
                if et == "impression":
                    imp_b += 1
                elif et == "click":
                    clk_b += 1

            if et == "click" and bid:
                book_clicks[bid] = book_clicks.get(bid, 0) + 1

        ctr_a = round(clk_a / imp_a, 4) if imp_a > 0 else 0.0
        ctr_b = round(clk_b / imp_b, 4) if imp_b > 0 else 0.0

        top_books = [
            {"book_id": bid, "count": cnt}
            for bid, cnt in sorted(book_clicks.items(), key=lambda x: x[1], reverse=True)[:10]
        ]

        return {
            "variantA": {"impressions": imp_a, "clicks": clk_a, "ctr": ctr_a},
            "variantB": {"impressions": imp_b, "clicks": clk_b, "ctr": ctr_b},
            "total_events": len(self.events),
            "top_recommended_books": top_books,
        }

    def reset(self):
        self.events = []
