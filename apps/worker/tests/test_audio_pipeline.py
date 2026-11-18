import asyncio
import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.audio_pipeline import (
    BilingualChunker,
    AudioEngineAdapter,
    AudioStitcher,
    AIDisclosureGenerator,
    DailyAudioRateLimiter,
    AudioPipelineService,
    CreateAudioJobRequest
)
from src.ai.audio_pipeline.pipeline import ChapterInput

client = TestClient(app)

def test_bilingual_chunker_english():
    chunker = BilingualChunker(max_chunk_chars=300)
    text = "Dr. John Smith published a report at 3.14 PM on neural networks. It was revolutionary! Is it scalable? Yes, i.e., it scales well."
    sentences = chunker.split_into_sentences(text, language="en")

    assert len(sentences) == 4
    assert sentences[0] == "Dr. John Smith published a report at 3.14 PM on neural networks."
    assert sentences[1] == "It was revolutionary!"
    assert sentences[2] == "Is it scalable?"
    assert sentences[3] == "Yes, i.e., it scales well."

def test_bilingual_chunker_hindi_danda():
    chunker = BilingualChunker(max_chunk_chars=300)
    text = "डॉ. वर्मा ने नई तकनीक विकसित की। यह बहुत प्रभावी है॥ क्या यह उपयोगी होगा? हाँ!"
    sentences = chunker.split_into_sentences(text, language="hi")

    assert len(sentences) == 4
    assert "डॉ. वर्मा ने नई तकनीक विकसित की।" in sentences[0]
    assert "यह बहुत प्रभावी है॥" in sentences[1]
    assert "क्या यह उपयोगी होगा?" in sentences[2]
    assert "हाँ!" in sentences[3]

def test_chunker_grouping_respects_sentence_boundaries():
    chunker = BilingualChunker(max_chunk_chars=120)
    paragraphs = [
        "First sentence of the text. Second sentence which is slightly longer. Third short sentence.",
        "A whole new paragraph starts right here. And here is its conclusion."
    ]
    chunks = chunker.chunk_chapter("ch1", paragraphs, language="en")

    assert len(chunks) >= 2
    for c in chunks:
        assert c.char_count <= 150  # respects boundary
        assert len(c.text) > 0
    # Final chunk should flag paragraph end
    assert chunks[-1].is_paragraph_end is True

def test_audio_engine_adapter_synthesis():
    adapter = AudioEngineAdapter()
    result = asyncio.run(adapter.synthesize(
        text="Testing WAIMS audio engine adapter synthesis.",
        language="en",
        voice_gender="female"
    ))

    assert result.duration_seconds > 0
    assert len(result.audio_bytes) > 44
    assert result.audio_format == "wav"
    assert result.sample_rate == 24000

def test_ai_disclosure_generator():
    en_text = AIDisclosureGenerator.get_disclosure_text("en")
    hi_text = AIDisclosureGenerator.get_disclosure_text("hi")

    assert "artificial intelligence" in en_text
    assert "कृत्रिम बुद्धिमत्ता" in hi_text

    clip = asyncio.run(AIDisclosureGenerator.generate_disclosure_clip("en"))
    assert clip.duration_seconds > 0.5
    assert len(clip.audio_bytes) > 44

def test_audio_stitcher():
    stitcher = AudioStitcher(sample_rate=24000)
    adapter = AudioEngineAdapter()

    res1 = asyncio.run(adapter.synthesize("First sentence audio segment.", language="en"))
    res2 = asyncio.run(adapter.synthesize("Second sentence audio segment.", language="en"))

    chunks = [
        {"audio_bytes": res1.audio_bytes, "is_paragraph_end": False},
        {"audio_bytes": res2.audio_bytes, "is_paragraph_end": True},
    ]

    stitched = stitcher.stitch_chunks(chunks, sentence_silence_ms=250, paragraph_silence_ms=600)
    assert stitched.duration_seconds > res1.duration_seconds + res2.duration_seconds
    assert stitched.total_chunks == 2
    assert len(stitched.waveform) == 100
    assert all(0.0 <= pt <= 1.0 for pt in stitched.waveform)

def test_daily_rate_limiter_cap():
    limiter = DailyAudioRateLimiter()
    book_id = "book-rate-test-1"

    # First generation
    allowed, _ = limiter.can_generate(book_id, is_summary_mode=False)
    assert allowed is True
    limiter.record_generation(book_id, is_summary_mode=False, character_count=5000, cost_usd=0.05)

    # Second generation
    allowed, _ = limiter.can_generate(book_id, is_summary_mode=False)
    assert allowed is True
    limiter.record_generation(book_id, is_summary_mode=False, character_count=5000, cost_usd=0.05)

    # Third generation MUST BE REFUSED
    allowed, reason = limiter.can_generate(book_id, is_summary_mode=False)
    assert allowed is False
    assert "Daily rate cap exceeded" in reason

    # Summary mode is still allowed
    allowed_summary, _ = limiter.can_generate(book_id, is_summary_mode=True)
    assert allowed_summary is True

def test_pipeline_service_full_execution():
    pipeline = AudioPipelineService()
    req = CreateAudioJobRequest(
        book_id="book-e2e-sample",
        title="Sample Academic Treatise",
        chapters=[
            ChapterInput(
                id="ch1",
                title="Introduction and Background",
                paragraphs=[
                    "This is the opening paragraph of our scholarly volume. It establishes key concepts.",
                    "The second paragraph expands the empirical evidence and methodology."
                ]
            ),
            ChapterInput(
                id="ch2",
                title="Results and Discussion",
                paragraphs=[
                    "Results indicate robust statistical significance across all trials."
                ]
            )
        ],
        language="en",
        voice_gender="female"
    )

    job = pipeline.create_job(req)
    assert job.status == "queued"

    completed_job = asyncio.run(pipeline.execute_job(job.job_id, req))
    assert completed_job.status == "completed"
    assert completed_job.progress_percent == 100
    assert completed_job.manifest is not None
    assert completed_job.manifest.total_chapters == 2
    assert completed_job.manifest.disclosure_included is True
    assert completed_job.manifest.chapters[0].has_disclosure_clip is True
    assert completed_job.manifest.chapters[1].has_disclosure_clip is False

    # Stored audio files exist
    assert pipeline.get_audio_file("audiobooks/book-e2e-sample/ch1.wav") is not None
    assert pipeline.get_audio_file("audiobooks/book-e2e-sample/ch2.wav") is not None

def test_api_chunk_endpoint():
    res = client.post("/audio/chunk", json={
        "paragraphs": ["First sentence here. Second sentence follows.", "Another paragraph begins."],
        "language": "en",
        "max_chunk_chars": 200
    })
    assert res.status_code == 200
    data = res.json()
    assert data["total_chunks"] >= 2

def test_api_job_endpoints_and_rate_limit():
    book_id = "api-book-test-cap"
    payload = {
        "book_id": book_id,
        "title": "Quantum Computation",
        "chapters": [
            {"id": "c1", "title": "Intro", "paragraphs": ["Short test paragraph."]}
        ],
        "language": "en"
    }

    # Job 1
    res1 = client.post("/audio/jobs", json=payload)
    assert res1.status_code == 202
    job_id = res1.json()["job_id"]

    # Status check
    res_status = client.get(f"/audio/jobs/{job_id}")
    assert res_status.status_code == 200

    # Job 2
    res2 = client.post("/audio/jobs", json=payload)
    assert res2.status_code == 202

    # Job 3: MUST RETURN 429
    res3 = client.post("/audio/jobs", json=payload)
    assert res3.status_code == 429
    assert "Daily rate cap exceeded" in res3.json()["detail"]
