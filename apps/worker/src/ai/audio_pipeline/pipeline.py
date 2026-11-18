import uuid
import asyncio
import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any, Literal
from pydantic import BaseModel, Field

from .chunker import BilingualChunker, TextChunk
from .engine_adapter import AudioEngineAdapter, AudioSynthesisResult
from .stitcher import AudioStitcher, StitchResult
from .disclosure import AIDisclosureGenerator
from .rate_cap import default_rate_limiter, DailyAudioRateLimiter

logger = logging.getLogger(__name__)

class ChapterInput(BaseModel):
    id: str
    title: str
    paragraphs: List[str]

class CreateAudioJobRequest(BaseModel):
    book_id: str
    title: str
    chapters: List[ChapterInput]
    language: Literal["en", "hi"] = "en"
    voice_gender: Literal["female", "male"] = "female"
    speaking_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    summary_mode: bool = False
    preferred_engine: str = "indic_parler"
    fallback_engine: str = "sarvam_bulbul"

class ChapterAudioManifest(BaseModel):
    chapter_id: str
    title: str
    duration_seconds: float
    file_format: str = "wav"
    sample_rate: int
    total_chunks: int
    waveform: List[float] = Field(default_factory=list)
    has_disclosure_clip: bool = False

class AudiobookManifest(BaseModel):
    book_id: str
    title: str
    language: str
    voice_gender: str
    summary_mode: bool
    total_duration_seconds: float
    total_chapters: int
    disclosure_included: bool
    chapters: List[ChapterAudioManifest]
    generated_at: str
    total_cost_usd: float

class AudiobookJob(BaseModel):
    job_id: str
    book_id: str
    title: str
    language: str
    voice_gender: str
    summary_mode: bool
    status: Literal["queued", "processing", "completed", "failed", "cancelled"]
    progress_percent: int = 0
    current_step: str = "queued"
    total_chapters: int
    completed_chapters: int = 0
    total_chunks: int = 0
    completed_chunks: int = 0
    estimated_cost_usd: float = 0.0
    manifest: Optional[AudiobookManifest] = None
    error_message: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None

class AudioPipelineService:
    """
    Production end-to-end audio generation pipeline service.
    Orchestrates text chunking, spoken AI disclosure, TTS generation with retries/fallback,
    chapter audio stitching with EBU loudness normalization, and rate cap compliance.
    """

    def __init__(
        self,
        rate_limiter: DailyAudioRateLimiter = default_rate_limiter,
        chunker: BilingualChunker = None,
        stitcher: AudioStitcher = None
    ):
        self.rate_limiter = rate_limiter
        self.chunker = chunker or BilingualChunker(max_chunk_chars=400)
        self.stitcher = stitcher or AudioStitcher(sample_rate=24000)
        self.jobs: Dict[str, AudiobookJob] = {}
        self.generated_audio_store: Dict[str, bytes] = {}  # file_key -> audio bytes

    def create_job(self, req: CreateAudioJobRequest) -> AudiobookJob:
        # 1. Enforce Daily Rate Cap (OWASP A06: strict server-side limit)
        allowed, reason = self.rate_limiter.can_generate(req.book_id, req.summary_mode)
        if not allowed:
            raise ValueError(reason)

        job_id = f"audio-job-{uuid.uuid4()}"
        now = datetime.now(timezone.utc).isoformat()

        job = AudiobookJob(
            job_id=job_id,
            book_id=req.book_id,
            title=req.title,
            language=req.language,
            voice_gender=req.voice_gender,
            summary_mode=req.summary_mode,
            status="queued",
            progress_percent=0,
            current_step="Validating & chunking text",
            total_chapters=len(req.chapters),
            created_at=now
        )

        self.jobs[job_id] = job
        return job

    async def execute_job(self, job_id: str, req: CreateAudioJobRequest) -> AudiobookJob:
        job = self.jobs.get(job_id)
        if not job:
            raise ValueError(f"Job {job_id} not found")

        job.status = "processing"
        job.progress_percent = 5
        job.current_step = "Preparing text chunks"

        engine_adapter = AudioEngineAdapter(
            primary_engine=req.preferred_engine,
            fallback_engine=req.fallback_engine
        )

        try:
            # 1. Chunk all chapters
            chapter_chunks: Dict[str, List[TextChunk]] = {}
            total_chunks = 0
            for ch in req.chapters:
                chunks = self.chunker.chunk_chapter(
                    chapter_id=ch.id,
                    paragraphs=ch.paragraphs,
                    language=req.language
                )
                chapter_chunks[ch.id] = chunks
                total_chunks += len(chunks)

            job.total_chunks = max(1, total_chunks)
            job.progress_percent = 10
            job.current_step = "Synthesizing spoken AI disclosure"

            # 2. Spoken AI Disclosure Clip (India IT Rules 2026 compliance)
            disclosure_result = await AIDisclosureGenerator.generate_disclosure_clip(
                language=req.language,
                adapter=engine_adapter,
                voice_gender=req.voice_gender,
                sample_rate=24000
            )

            manifest_chapters: List[ChapterAudioManifest] = []
            accumulated_cost = disclosure_result.cost_usd
            total_characters = len(AIDisclosureGenerator.get_disclosure_text(req.language))
            completed_chunk_count = 0

            # 3. Synthesize and stitch each chapter
            for c_idx, ch in enumerate(req.chapters):
                if job.status == "cancelled":
                    logger.info(f"Audio job {job_id} was cancelled by author")
                    return job

                chunks = chapter_chunks.get(ch.id, [])
                synthesized_chunks_audio = []

                # Include disclosure clip at beginning of first chapter
                is_first_chapter = (c_idx == 0)
                if is_first_chapter:
                    synthesized_chunks_audio.append({
                        "audio_bytes": disclosure_result.audio_bytes,
                        "is_paragraph_end": True
                    })

                for chunk in chunks:
                    if job.status == "cancelled":
                        return job

                    # Synthesize chunk with automatic retry & fallback
                    res = await engine_adapter.synthesize(
                        text=chunk.text,
                        language=req.language,
                        voice_gender=req.voice_gender,
                        speaking_rate=req.speaking_rate,
                        sample_rate=24000
                    )

                    accumulated_cost += res.cost_usd
                    total_characters += chunk.char_count
                    completed_chunk_count += 1

                    synthesized_chunks_audio.append({
                        "audio_bytes": res.audio_bytes,
                        "is_paragraph_end": chunk.is_paragraph_end
                    })

                    # Update progress
                    chunk_progress = int(10 + (completed_chunk_count / max(1, total_chunks)) * 75)
                    job.progress_percent = min(85, chunk_progress)
                    job.completed_chunks = completed_chunk_count
                    job.current_step = f"Synthesizing chapter {c_idx + 1}/{len(req.chapters)} ({completed_chunk_count}/{total_chunks} chunks)"

                # 4. Stitch chapter chunks with silence insertion and loudness normalization
                job.current_step = f"Stitching and normalising chapter {c_idx + 1}"
                stitch_res = self.stitcher.stitch_chunks(
                    chunks_audio=synthesized_chunks_audio,
                    sentence_silence_ms=250,
                    paragraph_silence_ms=600,
                    normalize_target_rms=0.20
                )

                file_key = f"audiobooks/{req.book_id}/{ch.id}.wav"
                self.generated_audio_store[file_key] = stitch_res.audio_bytes

                manifest_chapters.append(ChapterAudioManifest(
                    chapter_id=ch.id,
                    title=ch.title,
                    duration_seconds=stitch_res.duration_seconds,
                    file_format="wav",
                    sample_rate=24000,
                    total_chunks=len(chunks),
                    waveform=stitch_res.waveform,
                    has_disclosure_clip=is_first_chapter
                ))

                job.completed_chapters = c_idx + 1

            # 5. Build final Audiobook Manifest
            total_duration = sum(c.duration_seconds for c in manifest_chapters)
            manifest = AudiobookManifest(
                book_id=req.book_id,
                title=req.title,
                language=req.language,
                voice_gender=req.voice_gender,
                summary_mode=req.summary_mode,
                total_duration_seconds=round(total_duration, 2),
                total_chapters=len(manifest_chapters),
                disclosure_included=True,
                chapters=manifest_chapters,
                generated_at=datetime.now(timezone.utc).isoformat(),
                total_cost_usd=round(accumulated_cost, 4)
            )

            # 6. Record rate cap usage
            self.rate_limiter.record_generation(
                book_id=req.book_id,
                is_summary_mode=req.summary_mode,
                character_count=total_characters,
                cost_usd=accumulated_cost
            )

            job.status = "completed"
            job.progress_percent = 100
            job.current_step = "Completed"
            job.manifest = manifest
            job.estimated_cost_usd = round(accumulated_cost, 4)
            job.completed_at = datetime.now(timezone.utc).isoformat()

            logger.info(f"Successfully generated audiobook {job_id} for book {req.book_id} (duration={total_duration:.1f}s)")
            return job

        except Exception as exc:
            logger.error(f"Audio generation failed for job {job_id}: {exc}", exc_info=True)
            job.status = "failed"
            job.error_message = "Audio generation failed"
            job.completed_at = datetime.now(timezone.utc).isoformat()
            return job

    def cancel_job(self, job_id: str) -> AudiobookJob:
        job = self.jobs.get(job_id)
        if not job:
            raise ValueError(f"Job {job_id} not found")
        if job.status in ("completed", "failed"):
            raise ValueError(f"Cannot cancel job in state {job.status}")
        job.status = "cancelled"
        job.current_step = "Cancelled by author"
        job.completed_at = datetime.now(timezone.utc).isoformat()
        return job

    def get_job(self, job_id: str) -> Optional[AudiobookJob]:
        return self.jobs.get(job_id)

    def get_audio_file(self, file_key: str) -> Optional[bytes]:
        return self.generated_audio_store.get(file_key)

default_audio_pipeline = AudioPipelineService()
