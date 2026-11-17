from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
from src.ai.models import AICompletionRequest, AICompletionResponse, UsageRecord
from src.ai.gateway import AIGateway

router = APIRouter(prefix="/ai", tags=["ai-gateway"])
gateway = AIGateway()


@router.post("/generate", response_model=AICompletionResponse)
async def generate_completion(req: AICompletionRequest) -> AICompletionResponse:
    try:
        return await gateway.execute(req)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Gateway error: {str(e)}")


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
