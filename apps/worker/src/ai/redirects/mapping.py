from urllib.parse import urlparse
from typing import Dict, Any, List

TOP_50_LEGACY_REDIRECTS: List[Dict[str, str]] = [
    # 1-5 Core / Home
    {"legacy_path": "/", "target_path": "/", "category": "core"},
    {"legacy_path": "/index.html", "target_path": "/", "category": "core"},
    {"legacy_path": "/index.php", "target_path": "/", "category": "core"},
    {"legacy_path": "/home", "target_path": "/", "category": "core"},
    {"legacy_path": "/home.html", "target_path": "/", "category": "core"},

    # 6-8 About
    {"legacy_path": "/about.html", "target_path": "/about", "category": "core"},
    {"legacy_path": "/about-us", "target_path": "/about", "category": "core"},
    {"legacy_path": "/about.php", "target_path": "/about", "category": "core"},

    # 9-12 Services & Pricing
    {"legacy_path": "/services", "target_path": "/pricing", "category": "services"},
    {"legacy_path": "/services.html", "target_path": "/pricing", "category": "services"},
    {"legacy_path": "/publishing-services", "target_path": "/pricing", "category": "services"},
    {"legacy_path": "/editorial-services.php", "target_path": "/pricing", "category": "services"},

    # 13-18 Journals & Issues
    {"legacy_path": "/journal", "target_path": "/catalog?type=journal", "category": "journals"},
    {"legacy_path": "/journals", "target_path": "/catalog?type=journal", "category": "journals"},
    {"legacy_path": "/ijaresm", "target_path": "/catalog?type=journal", "category": "journals"},
    {"legacy_path": "/ijaresm.html", "target_path": "/catalog?type=journal", "category": "journals"},
    {"legacy_path": "/current-issue.php", "target_path": "/catalog?type=journal", "category": "journals"},
    {"legacy_path": "/past-issues.php", "target_path": "/catalog?type=journal", "category": "journals"},

    # 19-25 Books & Publications
    {"legacy_path": "/books", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/books.html", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/books.php", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/book-publication", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/publications", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/publications.html", "target_path": "/catalog", "category": "books"},
    {"legacy_path": "/blank-books", "target_path": "/catalog?type=blank_book", "category": "books"},

    # 26-36 Authors & Submissions
    {"legacy_path": "/author-guidelines", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/guidelines.html", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/guidelines.php", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/submit-paper", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/submit-paper.php", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/submission", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/submission.html", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/peer-review-process", "target_path": "/publish", "category": "authors"},
    {"legacy_path": "/editorial-board", "target_path": "/about", "category": "authors"},
    {"legacy_path": "/editorial-board.html", "target_path": "/about", "category": "authors"},
    {"legacy_path": "/advisory-board.php", "target_path": "/about", "category": "authors"},

    # 37-40 Events & Conferences
    {"legacy_path": "/awards", "target_path": "/events", "category": "events"},
    {"legacy_path": "/conferences", "target_path": "/events", "category": "events"},
    {"legacy_path": "/events", "target_path": "/events", "category": "events"},
    {"legacy_path": "/webinars.html", "target_path": "/events", "category": "events"},

    # 41-43 Memberships & Subscriptions
    {"legacy_path": "/membership", "target_path": "/pricing", "category": "services"},
    {"legacy_path": "/membership.php", "target_path": "/pricing", "category": "services"},
    {"legacy_path": "/plans", "target_path": "/pricing", "category": "services"},

    # 44-46 Contact
    {"legacy_path": "/contact", "target_path": "/contact", "category": "core"},
    {"legacy_path": "/contact.html", "target_path": "/contact", "category": "core"},
    {"legacy_path": "/contact-us.php", "target_path": "/contact", "category": "core"},

    # 47-50 Legal & Terms
    {"legacy_path": "/privacy-policy", "target_path": "/privacy/dpdp", "category": "legal"},
    {"legacy_path": "/privacy.html", "target_path": "/privacy/dpdp", "category": "legal"},
    {"legacy_path": "/terms-and-conditions", "target_path": "/terms", "category": "legal"},
    {"legacy_path": "/terms.html", "target_path": "/terms", "category": "legal"},
]


def sanitize_redirect_destination(target: str) -> str:
    """OWASP A01 open-redirect protection."""
    if not target:
        return "/"
    if target.startswith("//"):
        return "/"
    if target.startswith("http://") or target.startswith("https://"):
        try:
            parsed = urlparse(target)
            if parsed.hostname in ["waims.org", "www.waims.org"]:
                return parsed.path + (f"?{parsed.query}" if parsed.query else "")
            return "/"
        except Exception:
            return "/"
    return target if target.startswith("/") else f"/{target}"

