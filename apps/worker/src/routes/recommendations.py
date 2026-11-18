from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from ..ai.recommendations import RecommendationsService

router = APIRouter(prefix="/ai/recommendations", tags=["recommendations"])

# Empty by default until real opted-in published books are registered
_service = RecommendationsService()


class FeedRequest(BaseModel):
    user_id: Optional[str] = None
    book_id: Optional[str] = None
    limit: int = 6
    variant: str = "auto"
    include_editorial: bool = True
    dpdp_consent: bool = True


class MoreLikeThisRequest(BaseModel):
    book_id: str
    limit: int = 5


class TrackingEventRequest(BaseModel):
    event_type: str
    user_id: Optional[str] = None
    book_id: str
    variant: str
    position: int = 0
    timestamp: Optional[str] = None


@router.post("/feed")
def get_recommendation_feed(req: FeedRequest):
    """Returns personalized recommendation feed with A/B variant assignment."""
    try:
        res = _service.get_feed(
            user_id=req.user_id,
            book_id=req.book_id,
            limit=req.limit,
            variant=req.variant,
            include_editorial=req.include_editorial,
            dpdp_consent=req.dpdp_consent,
        )
        return res
    except Exception:
        raise HTTPException(status_code=500, detail="Recommendation feed generation failed")


@router.post("/more-like-this")
def get_more_like_this(req: MoreLikeThisRequest):
    """Returns content-based similar books using vector cosine similarity."""
    try:
        items = _service.get_more_like_this(req.book_id, req.limit)
        return {"items": items, "count": len(items)}
    except Exception:
        raise HTTPException(status_code=500, detail="Similar-books lookup failed")


@router.post("/track")
def track_event(req: TrackingEventRequest):
    """Tracks recommendation impression and click events for A/B testing."""
    try:
        _service.track_event(req.model_dump())
        return {"status": "recorded"}
    except Exception:
        raise HTTPException(status_code=500, detail="Event tracking failed")


@router.get("/admin/stats")
def get_admin_stats():
    """Returns A/B testing variant performance and CTR metrics."""
    try:
        stats = _service.get_admin_stats()
        return stats
    except Exception:
        raise HTTPException(status_code=500, detail="Stats retrieval failed")
