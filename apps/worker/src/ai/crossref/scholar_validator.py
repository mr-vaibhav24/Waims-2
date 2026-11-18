from typing import Dict, Any, List


def generate_scholar_meta_tags(book: Dict[str, Any]) -> Dict[str, Any]:
    """Generates Highwire Press citation_* tags for Google Scholar."""
    pub_year = book.get("publication_year", 2026)
    pub_month = str(book.get("publication_month", 1)).zfill(2)
    pub_day = str(book.get("publication_day", 1)).zfill(2)

    authors = [
        f"{c.get('last_name', '')}, {c.get('first_name', '')}".strip()
        for c in book.get("contributors", [])
    ]

    tags = {
        "citation_title": book.get("title", ""),
        "citation_publication_date": f"{pub_year}/{pub_month}/{pub_day}",
        "citation_abstract_html_url": book.get("resource_pdp_url", ""),
        "citation_publisher": book.get("publisher", "WAIMS Academic Press"),
        "citation_language": book.get("language", "en"),
        "citation_author": authors,
    }

    if book.get("doi"):
        tags["citation_doi"] = book["doi"]
    if book.get("isbn"):
        tags["citation_isbn"] = book["isbn"]
    if book.get("pdf_download_url"):
        tags["citation_pdf_url"] = book["pdf_download_url"]

    return tags


def validate_google_scholar_compliance(book: Dict[str, Any]) -> Dict[str, Any]:
    """Validates publication against the 4 Google Scholar inclusion guidelines."""
    checks = []

    # 1. Single paper per URL
    pdp_url = book.get("resource_pdp_url", "")
    is_valid_url = bool(pdp_url and pdp_url.startswith("http"))
    checks.append({
        "rule_id": "single_paper_url",
        "name": "One Academic Work Per Canonical URL",
        "passed": is_valid_url,
        "details": f"Canonical PDP URL verified: {pdp_url}" if is_valid_url else "Missing canonical PDP URL.",
    })

    # 2. Citation meta tags
    has_title = bool(book.get("title"))
    has_authors = bool(book.get("contributors"))
    has_date = bool(book.get("publication_year"))
    has_id = bool(book.get("doi") or book.get("isbn"))
    meta_passed = has_title and has_authors and has_date and has_id

    checks.append({
        "rule_id": "citation_meta_tags",
        "name": "Highwire Press / Google Scholar Citation Meta Tags",
        "passed": meta_passed,
        "details": "All essential citation_* tags present." if meta_passed else "Incomplete citation meta tags.",
    })

    # 3. Public abstract
    abstract = book.get("abstract", "")
    has_abstract = bool(len(abstract.strip()) >= 20)
    checks.append({
        "rule_id": "public_abstract",
        "name": "Publicly Accessible Abstract & Summary",
        "passed": has_abstract,
        "details": f"Public abstract verified ({len(abstract)} chars)." if has_abstract else "Abstract missing or under 20 chars.",
    })

    # 4. Crawlable PDF
    pdf_url = book.get("pdf_download_url", "")
    has_pdf = bool(pdf_url and pdf_url.startswith("http"))
    checks.append({
        "rule_id": "crawlable_pdf",
        "name": "Crawlable Full-Text or Sample PDF Link",
        "passed": has_pdf,
        "details": f"Direct PDF link verified: {pdf_url}" if has_pdf else "Missing crawlable PDF link.",
    })

    is_compliant = all(c["passed"] for c in checks)
    tags = generate_scholar_meta_tags(book)

    return {
        "book_id": book.get("book_id"),
        "is_compliant": is_compliant,
        "checks": checks,
        "generated_meta_tags": tags,
    }
