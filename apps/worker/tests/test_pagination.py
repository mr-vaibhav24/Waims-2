import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.ai.pagination import default_pagination_engine

client = TestClient(app)


def test_budget_calculation():
    budget = default_pagination_engine.calculate_budget("royal")
    assert budget["printableWidthMm"] == 111.0
    assert budget["printableHeightMm"] == 188.0
    assert budget["maxLinesPerPage"] >= 30
    assert budget["wordsPerPage"] >= 200


def test_hindi_typesetting_validation():
    valid_text = "इस ग्रंथ में प्राचीन और आधुनिक सिद्धांतों की मीमांसा की गई है। प्रत्येक अवधारणा का सूक्ष्म विश्लेषण प्रस्तुत है।"
    report = default_pagination_engine.validate_hindi(valid_text)
    assert report["valid"] is True
    assert report["dandaCount"] == 2
    assert report["hyphenationDisabled"] is True

    invalid_text = "गलत विराम चिह्न का प्रयोग ।"
    bad_report = default_pagination_engine.validate_hindi(invalid_text)
    assert bad_report["valid"] is False
    assert len(bad_report["issues"]) > 0


def test_render_manifest():
    chapters = [
        {
            "id": "ch-intro",
            "title": "Introduction to Literary Criticism",
            "html": "<p>Literary theory encompasses various approaches to textual analysis.</p><p>Formalism emphasizes the autonomy of the text itself.</p>",
            "footnotes": [{"index": 1, "text": "See Eagleton (1983)."}]
        },
        {
            "id": "ch-hermeneutics",
            "title": "Hermeneutic Traditions",
            "html": "<p>Hermeneutics explores the conditions of understanding and interpretation.</p>"
        }
    ]

    res = default_pagination_engine.render_manifest(
        book_id="book-test-1",
        book_title="Critical Perspectives",
        chapters=chapters,
        template_id="academic-monograph"
    )

    assert res["success"] is True
    assert res["cached"] is False
    manifest = res["manifest"]
    assert manifest["totalPages"] >= 2
    assert "ch-intro" in manifest["chapterMap"]
    assert "ch-hermeneutics" in manifest["chapterMap"]
    assert manifest["chapterMap"]["ch-hermeneutics"]["startPage"] >= 2


def test_render_caching():
    chapters = [
        {
            "id": "ch-1",
            "title": "Chapter 1",
            "html": "<p>Deterministic caching test content.</p>"
        }
    ]

    res1 = default_pagination_engine.render_manifest("book-cache", "Test", chapters)
    assert res1["cached"] is False

    res2 = default_pagination_engine.render_manifest("book-cache", "Test", chapters)
    assert res2["cached"] is True
    assert res2["manifest"]["settingsHash"] == res1["manifest"]["settingsHash"]


def test_api_endpoints():
    templates_res = client.get("/api/worker/pagination/templates")
    assert templates_res.status_code == 200
    data = templates_res.json()
    assert len(data["templates"]) >= 2

    render_res = client.post(
        "/api/worker/pagination/render",
        json={
            "bookId": "api-book-1",
            "bookTitle": "API Book",
            "chapters": [
                {
                    "id": "c1",
                    "title": "C1 Title",
                    "html": "<p>API rendering endpoint check.</p>"
                }
            ],
            "templateId": "academic-monograph"
        }
    )
    assert render_res.status_code == 200
    result = render_res.json()
    assert result["success"] is True
    assert result["manifest"]["totalPages"] >= 1


def test_qc_user_markup_is_escaped():
    from src.ai.pagination import default_pagination_engine
    res = default_pagination_engine.render_manifest(
        book_id="qc", book_title="T",
        chapters=[{"id": "c1", "title": "C", "html": "<p><img src=x onerror=alert(1)>hi</p><p><script>x</script></p>"}],
        template_id="academic-monograph", trim_id="royal")
    blob = str(res)
    assert "onerror" not in blob and "<script" not in blob
