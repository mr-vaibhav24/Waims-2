from datetime import datetime, timezone, timedelta
from typing import Dict, List, Tuple, Any
from pydantic import BaseModel, Field

class GenerationRecord(BaseModel):
    timestamp: datetime
    is_summary_mode: bool
    character_count: int
    cost_usd: float

class DailyAudioRateLimiter:
    """
    Enforces a strict daily cap of 2 full audiobook generations per book per day.
    Tracks character count and logged cost for billing and audit reporting.
    """

    MAX_FULL_GENERATIONS_PER_DAY = 2

    def __init__(self):
        # Maps book_id -> List[GenerationRecord]
        self._history: Dict[str, List[GenerationRecord]] = {}

    def _prune(self, book_id: str, now: datetime) -> None:
        cutoff = now - timedelta(hours=24)
        if book_id in self._history:
            self._history[book_id] = [
                rec for rec in self._history[book_id] if rec.timestamp > cutoff
            ]

    def can_generate(self, book_id: str, is_summary_mode: bool = False) -> Tuple[bool, str]:
        """
        Pre-flight check: evaluates whether the book has generation quota remaining today.
        """
        now = datetime.now(timezone.utc)
        self._prune(book_id, now)

        if is_summary_mode:
            return True, "Summary generation permitted"

        records = self._history.get(book_id, [])
        full_generations = [r for r in records if not r.is_summary_mode]

        if len(full_generations) >= self.MAX_FULL_GENERATIONS_PER_DAY:
            return (
                False,
                f"Daily rate cap exceeded: A maximum of {self.MAX_FULL_GENERATIONS_PER_DAY} full audio "
                f"generations per book per day is permitted. Please retry after 24 hours."
            )

        return True, "Allowed"

    def record_generation(
        self,
        book_id: str,
        is_summary_mode: bool = False,
        character_count: int = 0,
        cost_usd: float = 0.0
    ) -> None:
        """
        Records a completed or started generation in the rate tracking history.
        """
        now = datetime.now(timezone.utc)
        self._prune(book_id, now)

        if book_id not in self._history:
            self._history[book_id] = []

        self._history[book_id].append(
            GenerationRecord(
                timestamp=now,
                is_summary_mode=is_summary_mode,
                character_count=character_count,
                cost_usd=cost_usd
            )
        )

    def get_quota(self, book_id: str) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        self._prune(book_id, now)

        records = self._history.get(book_id, [])
        full_generations = [r for r in records if not r.is_summary_mode]
        total_cost = sum(r.cost_usd for r in records)

        return {
            "book_id": book_id,
            "full_generations_today": len(full_generations),
            "max_daily_generations": self.MAX_FULL_GENERATIONS_PER_DAY,
            "remaining_today": max(0, self.MAX_FULL_GENERATIONS_PER_DAY - len(full_generations)),
            "total_cost_usd_today": round(total_cost, 4)
        }

    def reset(self) -> None:
        self._history.clear()

default_rate_limiter = DailyAudioRateLimiter()
