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


def test_plural_subject_not_flagged():
    from src.ai.grammar import EnglishGrammarRules
    issues = EnglishGrammarRules().check("The students do not agree.")
    assert not [i for i in issues if i["ruleId"] == "EN_SVA_DO_NOT"]


def test_languagetool_used_when_configured(monkeypatch):
    from src.ai.grammar import languagetool, default_grammar_engine
    fake = [{"id": "lt_x", "message": "m", "shortMessage": "s", "offset": 0, "length": 3, "type": "spelling",
             "severity": "error", "ruleId": "LT_X", "replacements": ["The"], "context": {"text": "Teh", "offset": 0, "length": 3},
             "language": "en"}]
    monkeypatch.setattr(languagetool, "check_english", lambda text, timeout=8.0: fake)
    report = default_grammar_engine.check("Teh result", lang="en")
    assert "languagetool" in report["engines"]
    assert report["issues"][0]["ruleId"] == "LT_X"


def test_languagetool_down_falls_back_to_rules(monkeypatch):
    monkeypatch.setenv("LANGUAGETOOL_URL", "http://127.0.0.1:9")
    from src.ai.grammar import default_grammar_engine
    report = default_grammar_engine.check("the the result", lang="en")
    assert report["engines"] == ["waims-english-rules"]
    assert report["totalIssues"] >= 1


def test_unknown_hindi_word_is_only_a_hint():
    from src.ai.grammar import HindiSpellChecker
    for issue in HindiSpellChecker().check("यह विज्ञापन पुस्तक है"):
        if issue["ruleId"] == "HINDI_UNKNOWN_WORD":
            assert issue["severity"] == "info"


def test_oversized_text_rejected():
    r = client.post("/grammar/check", json={"text": "a" * 20_001})
    assert r.status_code == 422


def test_hunspell_hi_morphological_inflections():
    from src.ai.grammar.hindi_spelling import HindiSpellChecker
    speller = HindiSpellChecker()

    assert speller.is_valid_word("किताबें") is True
    assert speller.is_valid_word("किताबों") is True
    assert speller.is_valid_word("लड़के") is True
    assert speller.is_valid_word("लड़कियों") is True
    assert speller.is_valid_word("विश्वविद्यालयों") is True

    assert speller.is_valid_word("करता") is True
    assert speller.is_valid_word("करती") is True
    assert speller.is_valid_word("करते") is True
    assert speller.is_valid_word("करेगा") is True
    assert speller.is_valid_word("करेंगे") is True

    assert speller.is_valid_word("अच्छे") is True
    assert speller.is_valid_word("अच्छी") is True

    issues = speller.check("यह कितापे बहुत अच्छी है।")
    assert any(i["ruleId"] == "HINDI_SPELL_ERROR" and "किताबें" in i["replacements"] for i in issues)

