import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.grammar import default_grammar_engine

client = TestClient(app)


def test_english_grammar_rules():
    sample_text = (
        "In this chapter, the the results are presented. "
        "He do not agree with the primary thesis, and "
        "the group of researchers are examining the data ."
    )

    report = default_grammar_engine.check(sample_text, lang="en")

    assert report["language"] == "en"
    assert report["totalIssues"] >= 4

    rule_ids = [i["ruleId"] for i in report["issues"]]
    assert "EN_DUPLICATE_WORD" in rule_ids
    assert "EN_SVA_DO_NOT" in rule_ids
    assert "EN_COLLECTIVE_NOUN_SVA" in rule_ids
    assert "EN_SPACE_BEFORE_PUNCTUATION" in rule_ids

    dup_issue = next(i for i in report["issues"] if i["ruleId"] == "EN_DUPLICATE_WORD")
    assert dup_issue["replacements"] == ["the"]

    sva_issue = next(i for i in report["issues"] if i["ruleId"] == "EN_SVA_DO_NOT")
    assert "He does not" in sva_issue["replacements"]


def test_hindi_spelling_checker():
    hindi_text = "इस शोध पत्र की प्रस्तावनाा में साहित्‍य और पर्यावरन पर चर्चा है।"

    report = default_grammar_engine.check(hindi_text, lang="hi")

    assert report["language"] == "hi"
    assert report["totalIssues"] >= 2

    typo_issues = [i for i in report["issues"] if i["type"] == "spelling"]
    assert len(typo_issues) >= 2

    # Verify replacement suggestion for प्रस्तावनाा
    p_issue = next(i for i in typo_issues if i["ruleId"] == "HINDI_SPELL_ERROR" and "प्रस्तावना" in i["replacements"])
    assert "प्रस्तावना" in p_issue["replacements"]


def test_hindi_grammar_rules():
    # 1. Gender error: "लड़का लिख रही है"
    # 2. Number error: "लड़के पढ़ता है"
    # 3. Honorific error: "गांधीजी देश के राष्ट्रपिता था"
    hindi_grammar_text = (
        "लड़का लिख रही है। "
        "लड़के पढ़ता है। "
        "गांधीजी देश के राष्ट्रपिता था।"
    )

    report = default_grammar_engine.check(hindi_grammar_text, lang="hi")

    assert report["language"] == "hi"
    rule_ids = [i["ruleId"] for i in report["issues"]]
    assert "HI_GENDER_VERB_MASC" in rule_ids
    assert "HI_NUMBER_VERB_PLURAL" in rule_ids
    assert "HI_HONORIFIC_PLURAL" in rule_ids

    gender_issue = next(i for i in report["issues"] if i["ruleId"] == "HI_GENDER_VERB_MASC")
    assert "लड़का लिख रहा है" in gender_issue["replacements"]


def test_grammar_ignored_words():
    text_with_typo = "पुस्तक की प्रस्तावनाा में विवरण है।"
    # Without ignore
    res1 = default_grammar_engine.check(text_with_typo, lang="hi")
    assert res1["totalIssues"] == 1

    # With ignore
    res2 = default_grammar_engine.check(text_with_typo, lang="hi", ignored_words=["प्रस्तावनाा"])
    assert res2["totalIssues"] == 0


def test_grammar_http_endpoint():
    res = client.post("/grammar/check", json={
        "text": "The student do not understand why the the equation failed .",
        "language": "en"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["language"] == "en"
    assert data["totalIssues"] >= 3
    assert data["checkedCharacters"] > 0
    assert data["executionTimeMs"] >= 0
