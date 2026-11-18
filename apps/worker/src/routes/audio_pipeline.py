import asyncio
from fastapi import APIRouter, HTTPException, BackgroundTasks, Response
from pydantic import BaseModel
from typing import List, Optional

from ..ai.audio_pipeline import (
    AudioPipelineService,
    CreateAudioJobRequest,
    AudiobookJob,
    BilingualChunker,
    default_audio_pipeline
)
from ..ai.audio_pipeline.rate_cap import default_rate_limiter

router = APIRouter(prefix="/audio", tags=["Audio Pipeline"])

class ChunkRequest(BaseModel):
    paragraphs: List[str]
    language: str = "en"
    max_chunk_chars: int = 400

@router.post("/jobs", response_model=AudiobookJob, status_code=202)
async def create_audio_job(request: CreateAudioJobRequest, background_tasks: BackgroundTasks):
    try:
        job = default_audio_pipeline.create_job(request)
    except ValueError as exc:
        # Rate limit or validation failure
        is_cap = "Daily rate cap" in exc.args[0] if exc.args and isinstance(exc.args[0], str) else False
        if is_cap:
            raise HTTPException(status_code=429, detail="Daily audio generation rate cap exceeded")
        raise HTTPException(status_code=400, detail="Invalid audio generation job request")

    # Execute asynchronously in background tasks
    background_tasks.add_task(default_audio_pipeline.execute_job, job.job_id, request)
    return job

@router.get("/jobs/{job_id}", response_model=AudiobookJob)
async def get_audio_job_status(job_id: str):
    job = default_audio_pipeline.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")
    return job

@router.post("/jobs/{job_id}/cancel", response_model=AudiobookJob)
async def cancel_audio_job(job_id: str):
    try:
        return default_audio_pipeline.cancel_job(job_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Unable to cancel audio job")

@router.get("/quota/{book_id}")
async def get_book_audio_quota(book_id: str):
    return default_rate_limiter.get_quota(book_id)

@router.post("/chunk")
async def chunk_text(request: ChunkRequest):
    chunker = BilingualChunker(max_chunk_chars=request.max_chunk_chars)
    chunks = chunker.chunk_chapter(
        chapter_id="temp",
        paragraphs=request.paragraphs,
        language=request.language
    )
    return {
        "total_chunks": len(chunks),
        "chunks": [c.model_dump() for c in chunks]
    }

@router.get("/stream/{book_id}/{chapter_id}")
async def stream_chapter_audio(book_id: str, chapter_id: str):
    file_key = f"audiobooks/{book_id}/{chapter_id}.wav"
    audio_bytes = default_audio_pipeline.get_audio_file(file_key)
    if not audio_bytes:
        raise HTTPException(status_code=404, detail="Audio file not found")

    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={
            "Content-Disposition": f'inline; filename="{chapter_id}.wav"',
            "Accept-Ranges": "bytes",
        }
    )
