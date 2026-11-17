from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
from src.ai.models import AICompletionRequest, AICompletionResponse, UsageRecord
import logging

from src.ai.gateway import AIGateway
from src.ai.providers.base import ProviderUnavailable

log = logging.getLogger("waims.ai")

router = APIRouter(prefix="/ai", tags=["ai-gateway"])
gateway = AIGateway()


@router.post("/generate", response_model=AICompletionResponse)
async def generate_completion(req: AICompletionRequest) -> AICompletionResponse:
    try:
        return await gateway.execute(req)
    except ProviderUnavailable as e:
        log.warning("AI provider unavailable: %s", e)
        raise HTTPException(status_code=503, detail="AI service is temporarily unavailable")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        log.exception("AI gateway failure")
        raise HTTPException(status_code=500, detail="AI gateway error")


@router.get("/usage", response_model=List[UsageRecord])
async def get_usage_records(user_id: Optional[str] = Query(None)) -> List[UsageRecord]:
    records = gateway.usage_tracker.records
    if user_id:
        return [r for r in records if r.user_id == user_id]
    return records


@router.get("/providers")
async def list_providers():
    return {
        "default": gateway.default_provider,
        "available": [p.value for p in gateway.providers.keys()]
    }
