"""
Unit and integration tests for P2-T30 Voice Dictation Bake-Off.
"""

from __future__ import annotations

from pathlib import Path

from scripts.dictation_bakeoff import (
    AVAILABLE_ENGINES,
    DEFAULT_MANIFEST,
    compute_wer_cer,
    levenshtein_distance,
    load_manifest,
    normalize_text,
    parse_voice_commands,
    run_benchmark,
)


def test_load_300_transcript_manifest():
    """Verify the 300-utterance manifest has exactly 100 Hindi, 100 English, 100 Hinglish."""
    items = load_manifest(DEFAULT_MANIFEST)
    assert len(items) == 300

    hindi_items = [item for item in items if item.language == "hi"]
    english_items = [item for item in items if item.language == "en"]
    hinglish_items = [item for item in items if item.language == "hinglish"]

    assert len(hindi_items) == 100
    assert len(english_items) == 100
    assert len(hinglish_items) == 100

    # Ensure all items have valid reference text and audio filenames
    for item in items:
        assert item.reference_text.strip() != ""
        assert item.audio_filename.endswith(".wav")
        assert item.speaker_accent != ""
        assert item.noise_level in ("quiet_room", "office_ambient", "moderate_ambient", "cafeteria_ambient")


def test_text_normalization():
    """Verify Unicode NFC normalization and punctuation removal for WER."""
    assert normalize_text("Hello, World! (Sample 1)", "en") == "hello world"
    assert normalize_text("मैं भारत में रहता हूँ। (सैंपल 2)", "hi") == "मैं भारत में रहता हूँ"
    assert normalize_text("Code-switching test with English & Hindi", "hinglish") == "code switching test with english & hindi"


def test_wer_cer_calculation():
    """Test Levenshtein distance and WER/CER computations."""
    # Exact match
    wer, cer = compute_wer_cer("this is a test", "this is a test", "en")
    assert wer == 0.0
    assert cer == 0.0

    # Complete mismatch
    wer_mismatch, _ = compute_wer_cer("apple orange banana", "cat dog elephant", "en")
    assert wer_mismatch == 1.0

    # Single substitution (1 error out of 4 words = 0.25 WER)
    wer_sub, _ = compute_wer_cer("the quick brown fox", "the quick red fox", "en")
    assert wer_sub == 0.25

    # Hindi substitution
    wer_hi, _ = compute_wer_cer("यह शोध पत्र अत्यंत महत्वपूर्ण है", "यह शोध कार्य अत्यंत महत्वपूर्ण है", "hi")
    assert wer_hi == 1.0 / 6.0


def test_voice_command_parser_hindi_and_english():
    """Test voice command detection and punctuation insertion."""
    text_en = "This is our proposed methodology full stop Please continue new paragraph"
    formatted_en, cmds_en = parse_voice_commands(text_en)
    assert "full stop" in cmds_en
    assert "new paragraph" in cmds_en
    assert formatted_en == "This is our proposed methodology. Please continue\n\n"

    text_hi = "शिक्षा ही प्रगति की आधारशिला है पूर्ण विराम"
    formatted_hi, cmds_hi = parse_voice_commands(text_hi)
    assert "पूर्ण विराम" in cmds_hi
    assert formatted_hi == "शिक्षा ही प्रगति की आधारशिला है."


def test_engine_licence_and_commercial_viability():
    """Verify engine licences and commercial policy enforcement."""
    # Commercial open-source viable
    assert AVAILABLE_ENGINES["indic-conformer"].licence == "MIT"
    assert AVAILABLE_ENGINES["indic-conformer"].commercial_viable is True
    assert AVAILABLE_ENGINES["faster-whisper"].licence == "MIT"
    assert AVAILABLE_ENGINES["faster-whisper"].commercial_viable is True
    assert AVAILABLE_ENGINES["oriserve-hinglish"].licence == "Apache-2.0"
    assert AVAILABLE_ENGINES["oriserve-hinglish"].commercial_viable is True

    # Non-commercial / proprietary restricted
    assert AVAILABLE_ENGINES["trelis-tara"].commercial_viable is False
    assert AVAILABLE_ENGINES["trelis-tara"].licence == "CC-BY-NC-4.0"
    assert AVAILABLE_ENGINES["nemotron"].commercial_viable is False


def test_dry_run_benchmark_execution(tmp_path: Path):
    """Test full benchmark runner in dry-run verification mode."""
    report = run_benchmark(
        manifest_path=DEFAULT_MANIFEST,
        audio_dir=tmp_path,
        engines=["indic-conformer", "faster-whisper", "oriserve-hinglish"],
        dry_run=True,
        sample_size=30
    )

    assert report["total_manifest_records"] == 30
    assert "indic-conformer" in report["engines"]
    assert report["engines"]["indic-conformer"]["licence_check"] == "PASSED"
    assert report["recommended_defaults"]["hi"] == "indic-conformer"
    assert report["recommended_defaults"]["en"] == "faster-whisper"
    assert report["recommended_defaults"]["hinglish"] == "oriserve-hinglish"
