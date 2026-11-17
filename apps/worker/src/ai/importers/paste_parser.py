import re
import uuid
from typing import List, Dict, Any


class PasteParser:
    """
    Parses pasted text or sanitized rich HTML from clipboard into editor blocks.
    Strips XSS vectors and formats into structured AST.
    """

    DANGEROUS_TAGS_PATTERN = re.compile(
        r"<\s*(script|object|embed|iframe|link|style)[^>]*>[\s\S]*?<\s*/\s*\1\s*>|<\s*(script|object|embed|iframe|link|style)[^>]*>",
        re.IGNORECASE
    )
    EVENT_HANDLER_PATTERN = re.compile(r"\s+on\w+\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s>]+)", re.IGNORECASE)

    def parse_paste(self, content: str, is_html: bool = False) -> Dict[str, Any]:
        warnings: List[Dict[str, Any]] = []
        cleaned_content = content

        if is_html or ("<" in content and ">" in content):
            # Check for stripped scripts
            if self.DANGEROUS_TAGS_PATTERN.search(cleaned_content) or self.EVENT_HANDLER_PATTERN.search(cleaned_content):
                warnings.append({
                    "code": "xss_script_stripped",
                    "message": "Dangerous script or embed tags detected in clipboard paste and removed.",
                    "severity": "dropped"
                })
                cleaned_content = self.DANGEROUS_TAGS_PATTERN.sub("", cleaned_content)
                cleaned_content = self.EVENT_HANDLER_PATTERN.sub("", cleaned_content)

            # Strip remaining raw html tags into plaintext blocks
            cleaned_content = re.sub(r"<br\s*/?>", "\n", cleaned_content)
            cleaned_content = re.sub(r"</p>", "\n\n", cleaned_content)
            cleaned_content = re.sub(r"<[^>]+>", "", cleaned_content)

        # Parse blocks
        raw_paragraphs = [p.strip() for p in cleaned_content.split("\n\n") if p.strip()]
        elements: List[Dict[str, Any]] = []
        elements_count: Dict[str, int] = {
            "heading": 0,
            "paragraph": 0,
            "list_item": 0,
            "equation": 0,
        }

        for p in raw_paragraphs:
            # Check if block consists of individual list items
            sub_lines = [l.strip() for l in p.split("\n") if l.strip()]
            if len(sub_lines) > 1 and all(l.startswith(("- ", "* ", "• ")) or re.match(r"^\d+\.\s", l) for l in sub_lines):
                for l in sub_lines:
                    elements.append({
                        "id": f"elem_{uuid.uuid4().hex[:8]}",
                        "type": "list_item",
                        "text": l
                    })
                    elements_count["list_item"] += 1
                continue

            elem_id = f"elem_{uuid.uuid4().hex[:8]}"

            # Heading # ... ######
            h_match = re.match(r"^(#{1,6})\s+(.+)$", p)
            if h_match:
                level = len(h_match.group(1))
                text = h_match.group(2).strip()
                elements.append({
                    "id": elem_id,
                    "type": "heading",
                    "level": level,
                    "text": text
                })
                elements_count["heading"] += 1
            # Single list item
            elif p.startswith(("- ", "* ", "• ")) or re.match(r"^\d+\.\s", p):
                elements.append({
                    "id": elem_id,
                    "type": "list_item",
                    "text": p
                })
                elements_count["list_item"] += 1
            # Display math
            elif p.startswith("$$") and p.endswith("$$"):
                elements.append({
                    "id": elem_id,
                    "type": "equation",
                    "text": p
                })
                elements_count["equation"] += 1
            else:
                elements.append({
                    "id": elem_id,
                    "type": "paragraph",
                    "text": p
                })
                elements_count["paragraph"] += 1

        word_count = sum(len(e["text"].split()) for e in elements)
        estimated_pages = max(1, round(word_count / 300))

        return {
            "id": f"import_{uuid.uuid4().hex[:8]}",
            "originalFileName": "clipboard_paste",
            "format": "paste",
            "fileSizeBytes": len(content.encode("utf-8")),
            "pageCountEstimated": estimated_pages,
            "wordCount": word_count,
            "fidelityScorePct": 98.0 if not warnings else 90.0,
            "elementsCount": elements_count,
            "elements": elements,
            "warnings": warnings,
            "scannedClean": True,
            "createdAt": "2026-11-17T23:50:00Z"
        }
