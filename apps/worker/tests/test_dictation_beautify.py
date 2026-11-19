"""
Tests for P2-T32 Dictation Beautify API and 50-Paragraph Golden Evaluation Set.
"""

from __future__ import annotations

import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from src.main import app
from src.ai.dictation.beautify import (
    clean_disfluencies_rule_based,
    compute_edit_log_suggestions,
    default_beautify_service,
    extract_numbers_and_tokens,
)

EVAL_PATH = Path(__file__).resolve().parents[1] / "data" / "dictation_beautify_eval_50.json"


def test_rule_based_cleaning_hindi_english_hinglish():
    # Hindi filler and repetition cleanup
    raw_hi = "गाँव से लेकर मतलब शहरों तक का सफर बहुत बहुत लंबा था"
    clean_hi = clean_disfluencies_rule_based(raw_hi, "hi")
    assert "मतलब" not in clean_hi
    assert "बहुत बहुत" not in clean_hi
    assert clean_hi.endswith("।")

    # English filler and repetition cleanup
    raw_en = "We investigate, um, the foundational principles principles."
    clean_en = clean_disfluencies_rule_based(raw_en, "en")
    assert "um" not in clean_en
    assert "principles principles" not in clean_en
    assert clean_en.endswith(".")

    # Hinglish code-switching preserved
    raw_hg = "Maine matlab model training pipeline configure kar diya hai"
    clean_hg = clean_disfluencies_rule_based(raw_hg, "hinglish")
    assert "matlab" not in clean_hg
    assert "model training pipeline" in clean_hg


def test_edit_log_suggestions_word_diff():
    original = "The proposed methodology achieves, um, optimal results."
    cleaned = "The proposed methodology achieves optimal results."
    suggestions = compute_edit_log_suggestions(original, cleaned)

    assert len(suggestions) >= 1
    # Check that the filler span was captured
    filler_sugs = [s for s in suggestions if "um" in s.originalText]
    assert len(filler_sugs) == 1
    sug = filler_sugs[0]
    assert sug.rangeStart >= 0
    assert sug.rangeEnd > sug.rangeStart
    assert "filler" in sug.reason.lower()


@pytest.mark.anyio
async def test_50_paragraph_golden_evaluation_no_hallucinations():
    """Run through all 50 evaluation samples and assert zero added facts/numbers."""
    assert EVAL_PATH.exists(), f"Evaluation file missing: {EVAL_PATH}"
    with open(EVAL_PATH, "r", encoding="utf-8") as f:
        eval_items = json.load(f)

    assert len(eval_items) == 50

    for item in eval_items:
        raw_text = item["raw_text"]
        lang = item["language"]
        forbidden_facts = item.get("forbidden_new_facts", [])

        result = await default_beautify_service.beautify(
            raw_text=raw_text,
            language=lang,
            force_rule_based=True,
        )

        beautified = result.beautifiedText
        assert beautified != "", f"Empty result for item {item['id']}"

        # 1. Zero forbidden new facts or external entities
        for fact in forbidden_facts:
            assert fact not in beautified, f"Hallucinated fact '{fact}' in item {item['id']}: {beautified}"

        # 2. Zero new numbers
        orig_nums = extract_numbers_and_tokens(raw_text)
        cleaned_nums = extract_numbers_and_tokens(beautified)
        assert cleaned_nums.issubset(orig_nums), f"New numbers added in {item['id']}: {cleaned_nums - orig_nums}"

        # 3. Language & script preservation
        if lang == "hi":
            # Must contain Devanagari characters
            assert any("\u0900" <= c <= "\u097F" for c in beautified), f"Lost Devanagari in {item['id']}"
        elif lang == "en":
            # Must not contain Devanagari characters
            assert not any("\u0900" <= c <= "\u097F" for c in beautified), f"Spurious Devanagari in {item['id']}"

        # 4. Suggestions must be generated
        assert len(result.suggestions) >= 1, f"Expected suggestions for disfluent text in {item['id']}"


def test_http_dictation_beautify_endpoint():
    client = TestClient(app)
    response = client.post(
        "/dictation/beautify",
        json={
            "text": "Academic integrity demands, you know, rigorous citation citation.",
            "lang": "en",
            "force_rule_based": True,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert "originalText" in data
    assert "beautifiedText" in data
    assert "suggestions" in data
    assert "you know" not in data["beautifiedText"]
    assert "citation citation" not in data["beautifiedText"]
    assert len(data["suggestions"]) >= 1
