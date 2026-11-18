import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.alignment import (
    ForcedAligner,
    AlignmentQualityAssessor,
    ChapterAlignmentResult,
    QualityReport
)

client = TestClient(app)

def test_aligner_english():
    aligner = ForcedAligner()
    nodes = [
        {"page_id": "page-1", "sentence_id": "sent-1", "text": "Deep learning models transform biomedical research."},
        {"page_id": "page-1", "sentence_id": "sent-2", "text": "They provide high sensitivity and specificity in diagnostic trials."},
        {"page_id": "page-2", "sentence_id": "sent-3", "text": "Future work will expand the clinical validation cohorts."}
    ]

    result = aligner.align_chapter(
        chapter_id="ch-01",
        text_nodes=nodes,
        audio_bytes=b"",
        audio_duration_seconds=12.5,
        has_disclosure_clip=False,
        language="en"
    )

    assert result.chapter_id == "ch-01"
    assert result.total_duration_seconds == 12.5
    assert len(result.sentences) == 3
    assert result.quality_score >= 0.70
    assert result.flagged_for_review is False

    # Check sentence 1
    s1 = result.sentences[0]
    assert s1.page_id == "page-1"
    assert s1.sentence_id == "sent-1"
    assert len(s1.words) == 6
    assert s1.start == 0.0
    assert s1.end > s1.start

    # Check monotonicity of words
    for s in result.sentences:
        for i in range(1, len(s.words)):
            assert s.words[i].start >= s.words[i-1].end - 0.001
            assert s.words[i].end > s.words[i].start

def test_aligner_hindi():
    aligner = ForcedAligner()
    nodes = [
        {"page_id": "page-1", "sentence_id": "sent-hi-1", "text": "कृत्रिम बुद्धिमत्ता आधुनिक शोध का मुख्य आधार बन चुकी है।"},
        {"page_id": "page-1", "sentence_id": "sent-hi-2", "text": "यह नई तकनीकों को जन्म देती है॥"}
    ]

    result = aligner.align_chapter(
        chapter_id="ch-hi",
        text_nodes=nodes,
        audio_bytes=b"",
        audio_duration_seconds=9.0,
        has_disclosure_clip=False,
        language="hi"
    )

    assert len(result.sentences) == 2
    assert result.sentences[0].words[0].word == "कृत्रिम"
    assert result.sentences[0].words[1].word == "बुद्धिमत्ता"
    assert result.quality_score >= 0.70
    assert result.flagged_for_review is False

def test_aligner_with_disclosure_clip():
    aligner = ForcedAligner()
    nodes = [
        {"page_id": "page-1", "sentence_id": "sent-1", "text": "Opening sentence of chapter one."}
    ]

    result = aligner.align_chapter(
        chapter_id="ch-disc",
        text_nodes=nodes,
        audio_bytes=b"",
        audio_duration_seconds=10.0,
        has_disclosure_clip=True,
        disclosure_duration_seconds=3.6,
        language="en"
    )

    # First sentence must start at or after disclosure clip duration
    assert result.sentences[0].start >= 3.6
    assert result.sentences[0].words[0].start >= 3.6

def test_quality_assessor_pass():
    report = AlignmentQualityAssessor.evaluate(
        quality_score=0.92,
        issues=[]
    )
    assert report.passed is True
    assert report.flagged_for_review is False
    assert "Ready for read-along playback" in report.recommendation

def test_quality_assessor_low_score_flagged():
    report = AlignmentQualityAssessor.evaluate(
        quality_score=0.55,
        issues=["Low audio coverage ratio"]
    )
    assert report.passed is False
    assert report.flagged_for_review is True
    assert len(report.issues) > 0
    assert "Flagged for re-alignment" in report.recommendation

def test_quality_assessor_median_error():
    # Acceptance criteria: Median word-start error < 120 ms
    # Case A: Good accuracy (median ~45 ms)
    good_errors = [30.0, 42.0, 45.0, 50.0, 65.0]
    report_good = AlignmentQualityAssessor.evaluate(
        quality_score=0.88,
        reference_word_errors_ms=good_errors
    )
    assert report_good.passed is True
    assert report_good.median_word_error_ms == 45.0

    # Case B: High error (> 120 ms)
    bad_errors = [110.0, 130.0, 145.0, 160.0]
    report_bad = AlignmentQualityAssessor.evaluate(
        quality_score=0.85,
        reference_word_errors_ms=bad_errors
    )
    assert report_bad.passed is False
    assert report_bad.flagged_for_review is True
    assert any("exceeds 120.0ms limit" in iss for iss in report_bad.issues)

def test_api_alignment_endpoint():
    payload = {
        "chapter_id": "chap-test-api",
        "text_nodes": [
            {"page_id": "p1", "sentence_id": "s1", "text": "Statistical distributions in data analysis."}
        ],
        "audio_duration_seconds": 4.5,
        "has_disclosure_clip": False,
        "language": "en"
    }

    res = client.post("/alignment/align", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["result"]["chapter_id"] == "chap-test-api"
    assert data["quality_report"]["passed"] is True
    assert len(data["result"]["sentences"]) == 1

def test_api_alignment_empty_nodes_validation():
    res = client.post("/alignment/align", json={
        "chapter_id": "chap-empty",
        "text_nodes": [],
        "audio_duration_seconds": 5.0
    })
    assert res.status_code == 400

