from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import Dict, Any, Optional
import uuid

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobSubmitRequest(BaseModel):
    job_type: str = Field(..., description="Job type, e.g. qrate_analysis, plagiarism, grammar")
    payload: Dict[str, Any] = Field(default_factory=dict)


class JobSubmitResponse(BaseModel):
    job_id: str
    status: str
    message: str


@router.post("/", response_model=JobSubmitResponse, status_code=202)
async def submit_job(req: JobSubmitRequest) -> JobSubmitResponse:
    job_id = str(uuid.uuid4())
    return JobSubmitResponse(
        job_id=job_id,
        status="queued",
        message=f"Job {job_id} of type '{req.job_type}' queued successfully."
    )

