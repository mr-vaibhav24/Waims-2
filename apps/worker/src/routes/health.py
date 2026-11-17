from fastapi import APIRouter
from pydantic import BaseModel
import sys

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    python_version: str


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="waims-worker",
        version="0.1.0",
        python_version=sys.version.split()[0]
    )

