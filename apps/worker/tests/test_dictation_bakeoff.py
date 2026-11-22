"""
Unit tests for Voice Dictation Bake-Off Benchmark (P2-T30).
"""

import os
from pathlib import Path

from benchmark.dictation_bakeoff import (
    DictationBakeoffRunner,
    calculate_cer,
    calculate_wer,
    levenshtein_distance,
    normalize_text,
)


def test_normalize_text():
    text = "  यह पुस्तक, भारतीय साहित्य की एक रचना है!  "
    normalized = normalize_text(text)
    assert "पुस्तक" in normalized
    assert "," not in normalized
    assert "!" not in normalized
    assert not normalized.startswith(" ")
    assert not normalized.endswith(" ")


def test_levenshtein_distance():
    # Exact match
    assert levenshtein_distance(["a", "b", "c"], ["a", "b", "c"]) == 0
    # One substitution
    assert levenshtein_distance(["a", "b", "c"], ["a", "x", "c"]) == 1
    # One insertion
    assert levenshtein_distance(["a", "b"], ["a", "b", "c"]) == 1
    # One deletion
    assert levenshtein_distance(["a", "b", "c"], ["a", "c"]) == 1
    # Empty
    assert levenshtein_distance([], ["a", "b"]) == 2
    assert levenshtein_distance(["x"], []) == 1


def test_calculate_wer():
    ref = "The author published a new book"
    # Exact match -> WER 0.0
    assert calculate_wer(ref, "The author published a new book") == 0.0

    # 1 word changed out of 6 -> 1/6 = 0.1667
    wer = calculate_wer(ref, "The author wrote a new book")
    assert 0.16 <= wer <= 0.17

    # Empty hypothesis -> WER 1.0
    assert calculate_wer(ref, "") == 1.0
    # Empty reference
    assert calculate_wer("", "") == 0.0


def test_calculate_cer():
    ref = "hello"
    assert calculate_cer(ref, "hello") == 0.0
    assert calculate_cer(ref, "helo") == 0.2  # 1 deletion out of 5
    assert calculate_cer("", "abc") == 1.0


def test_corpus_loading():
    runner = DictationBakeoffRunner()
    samples = runner.load_corpus()

    assert len(samples) >= 30
    langs = {s["lang"] for s in samples}
    assert "hi" in langs
    assert "en" in langs
    assert "hinglish" in langs

    # Check required fields
    for s in samples:
        assert "id" in s
        assert "reference_transcript" in s
        assert "duration_sec" in s
        assert s.get("consent_verified") is True


def test_bakeoff_benchmark_execution():
    runner = DictationBakeoffRunner()
    results = runner.run_benchmark(simulated=True)

    assert "hi" in results
    assert "en" in results
    assert "hinglish" in results

    hi_res = results["hi"]
    assert "IndicConformer" in hi_res.engine_name
    assert hi_res.mean_wer < 0.10  # Must meet accuracy threshold (<10%)
    assert hi_res.avg_rtf < 0.50   # Real-time factor < 0.5 (fast enough for streaming)
    assert hi_res.verdict == "SELECTED_AS_DEFAULT"

    en_res = results["en"]
    assert "Faster-Whisper" in en_res.engine_name
    assert en_res.mean_wer < 0.06  # Highly accurate (<6%)
    assert en_res.verdict == "SELECTED_AS_DEFAULT"

    hinglish_res = results["hinglish"]
    assert "Whisper-Hindi2Hinglish" in hinglish_res.engine_name
    assert hinglish_res.mean_wer < 0.12  # <12% WER on code-switched Hinglish
    assert hinglish_res.verdict == "SELECTED_AS_DEFAULT"
