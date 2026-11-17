import re
import uuid
from typing import List, Dict, Any


class PdfParser:
    """
    Extracts structural text elements from PDF documents with heuristic
    detection of headings, running headers/footers, and page-split unwrapping.
    """

    RUNNING_HEADER_FOOTER_PATTERNS = [
        re.compile(r"^\s*page\s+\d+(\s+of\s+\d+)?\s*$", re.IGNORECASE),
        re.compile(r"^\s*\d+\s*$"),
        re.compile(r"^\s*waims\s+publishing\s+portal\s*$", re.IGNORECASE),
        re.compile(r"^\s*draft\s+manuscript\s*$", re.IGNORECASE),
    ]

    HEADING_PATTERNS = [
        re.compile(r"^(chapter\s+\d+[:\.\s]|part\s+[ivxlcdm]+[:\.\s])", re.IGNORECASE),
        re.compile(r"^(\d+\.\d+(\.\d+)?\s+[A-Z])"),
        re.compile(r"^[A-Z0-9\s,\-–:]{4,60}$"),  # All-caps short titles
    ]

    def parse_pdf_text(self, text_content: str, filename: str, file_size_bytes: int = 0) -> Dict[str, Any]:
        elements: List[Dict[str, Any]] = []
        warnings: List[Dict[str, Any]] = []
        elements_count: Dict[str, int] = {
            "heading": 0,
            "paragraph": 0,
            "list_item": 0,
            "footnote": 0,
        }

        # Check for non-text / scanned PDF
        if len(text_content.strip()) < 50:
            warnings.append({
                "code": "scanned_or_empty_pdf",
                "message": "PDF contains very little extractable text. OCR may be required for scanned pages.",
                "severity": "warning"
            })

        lines = [line.strip() for line in text_content.splitlines()]
        cleaned_blocks: List[Dict[str, Any]] = []
        current_para: List[str] = []

        def flush_current_para():
            nonlocal current_para
            if current_para:
                full_para = " ".join(current_para).strip()
                if full_para:
                    cleaned_blocks.append({"type": "paragraph", "text": full_para})
                current_para = []

        for line in lines:
            if not line:
                flush_current_para()
                continue

            # Check if running header or page number footer
            if any(p.match(line) for p in self.RUNNING_HEADER_FOOTER_PATTERNS):
                continue

            # Check if list item
            if line.startswith(("- ", "• ", "* ")) or re.match(r"^\d+\.\s", line):
                flush_current_para()
                cleaned_blocks.append({"type": "list_item", "text": line})
                continue

            # Hyphenated line continuation unwrapping (e.g. "simu-\nlation" -> "simulation")
            if current_para and current_para[-1].endswith("-"):
                current_para[-1] = current_para[-1][:-1] + line
            else:
                current_para.append(line)

        flush_current_para()

        for block in cleaned_blocks:
            elem_id = f"elem_{uuid.uuid4().hex[:8]}"
            text = block["text"]

            if block["type"] == "list_item":
                elements.append({
                    "id": elem_id,
                    "type": "list_item",
                    "text": text
                })
                elements_count["list_item"] += 1
            else:
                # Detect headings
                is_heading = False
                for h_pattern in self.HEADING_PATTERNS:
                    if h_pattern.match(text) and len(text) < 120 and not text.endswith("."):
                        is_heading = True
                        break

                if is_heading:
                    elements.append({
                        "id": elem_id,
                        "type": "heading",
                        "level": 1 if text.lower().startswith("chapter") else 2,
                        "text": text
                    })
                    elements_count["heading"] += 1
                else:
                    elements.append({
                        "id": elem_id,
                        "type": "paragraph",
                        "text": text
                    })
                    elements_count["paragraph"] += 1

        word_count = sum(len(e["text"].split()) for e in elements)
        estimated_pages = max(1, round(word_count / 300))

        dropped_penalties = sum(10 for w in warnings if w["severity"] == "dropped")
        warning_penalties = sum(3 for w in warnings if w["severity"] == "warning")
        fidelity = max(50.0, min(100.0, 95.0 - dropped_penalties - warning_penalties))

        return {
            "id": f"import_{uuid.uuid4().hex[:8]}",
            "originalFileName": filename,
            "format": "pdf",
            "fileSizeBytes": file_size_bytes or len(text_content.encode("utf-8")),
            "pageCountEstimated": estimated_pages,
            "wordCount": word_count,
            "fidelityScorePct": round(fidelity, 1),
            "elementsCount": elements_count,
            "elements": elements,
            "warnings": warnings,
            "scannedClean": True,
            "createdAt": "2026-11-17T23:50:00Z"
        }
