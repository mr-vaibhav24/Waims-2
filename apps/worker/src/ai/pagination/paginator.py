import hashlib
import html as html_lib
import json
import math
import re
from typing import Any, Dict, List, Optional


class PaginationEngine:
    """Server-side pagination and manifest generation engine."""

    STANDARD_TRIM_SIZES = {
        "royal": {"name": "Royal Octavo", "widthMm": 156, "heightMm": 234},
        "crown-quarto": {"name": "Crown Quarto", "widthMm": 189, "heightMm": 246},
        "demy-octavo": {"name": "Demy Octavo", "widthMm": 140, "heightMm": 216},
        "a5": {"name": "ISO A5", "widthMm": 148, "heightMm": 210},
        "a4": {"name": "ISO A4", "widthMm": 210, "heightMm": 297},
    }

    def __init__(self):
        self._cache: Dict[str, Dict[str, Any]] = {}

    def calculate_budget(self, trim_id: str = "royal", font_size_pt: float = 10.5, line_height: float = 1.45) -> Dict[str, Any]:
        trim = self.STANDARD_TRIM_SIZES.get(trim_id, self.STANDARD_TRIM_SIZES["royal"])
        # default margins: top 22mm, bottom 24mm, inside 25mm, outside 20mm
        printable_width = max(50.0, trim["widthMm"] - 25.0 - 20.0)
        printable_height = max(80.0, trim["heightMm"] - 22.0 - 24.0)

        line_height_mm = font_size_pt * line_height * 0.3528
        max_lines_per_page = int(printable_height // line_height_mm)
        avg_chars_per_line = int(printable_width // (font_size_pt * 0.18))
        words_per_page = int((max_lines_per_page * avg_chars_per_line) // 6)

        return {
            "printableWidthMm": printable_width,
            "printableHeightMm": printable_height,
            "lineHeightMm": line_height_mm,
            "maxLinesPerPage": max_lines_per_page,
            "avgCharsPerLine": avg_chars_per_line,
            "wordsPerPage": words_per_page,
        }

    def validate_hindi(self, text: str) -> Dict[str, Any]:
        issues = []
        has_zwnj = "\u200c" in text
        has_zwj = "\u200d" in text

        # Check for improper leading spaces before danda
        if re.search(r"\s+[।॥]", text):
            issues.append("Leading space found before Devanagari danda punctuation (।)")

        dandas = re.findall(r"[।॥]", text)
        return {
            "valid": len(issues) == 0,
            "issues": issues,
            "zwnjPreserved": has_zwnj,
            "zwjPreserved": has_zwj,
            "dandaCount": len(dandas),
            "hyphenationDisabled": True,
        }

    def render_manifest(
        self,
        book_id: str,
        book_title: str,
        chapters: List[Dict[str, Any]],
        template_id: str = "academic-monograph",
        trim_id: str = "royal"
    ) -> Dict[str, Any]:
        cache_key = hashlib.sha256(
            json.dumps({"b": book_id, "t": template_id, "tr": trim_id, "ch": chapters}, sort_keys=True).encode()
        ).hexdigest()

        if cache_key in self._cache:
            res = self._cache[cache_key].copy()
            res["cached"] = True
            return res

        budget = self.calculate_budget(trim_id)
        pages = []
        chapter_map = {}
        anchor_map = {}
        current_page = 1

        for idx, chapter in enumerate(chapters, 1):
            ch_id = chapter.get("id", f"ch-{idx}")
            ch_title = chapter.get("title", f"Chapter {idx}")
            html_content = chapter.get("html", "")
            footnotes = chapter.get("footnotes") or []

            # Extract paragraphs / blocks
            paras = re.findall(r"<p[^>]*>([\s\S]*?)</p>", html_content)
            if not paras:
                paras = [p.strip() for p in html_content.split("\n\n") if p.strip()]
            # QC (P2-T10): output is HTML, so keep plain text only and escape it (no raw user markup).
            paras = [html_lib.escape(re.sub(r"<[^>]*>", "", p_)) for p_ in paras]

            ch_start_page = current_page
            ch_pages = []

            # Page capacity calculation
            # Chapter opener deduction
            remaining_lines = budget["maxLinesPerPage"] - 10
            cur_page_paras = []

            for p in paras:
                plain_p = re.sub(r"<[^>]+>", "", p).strip()
                lines = max(1, math.ceil(len(plain_p) / budget["avgCharsPerLine"]))

                if cur_page_paras and remaining_lines - lines < 0:
                    # Flush page
                    is_verso = (current_page % 2 == 0)
                    is_start = (current_page == ch_start_page)
                    p_text = " ".join(cur_page_paras)
                    words = len(p_text.split())

                    page_obj = {
                        "pageNumber": current_page,
                        "displayPage": str(current_page),
                        "isVerso": is_verso,
                        "isRecto": not is_verso,
                        "isChapterStart": is_start,
                        "chapterId": ch_id,
                        "chapterTitle": ch_title,
                        "runningHeader": "" if is_start else (book_title if is_verso else ch_title),
                        "runningFooter": "" if is_start else str(current_page),
                        "wordCount": words,
                        "charCount": len(p_text),
                        "hasFootnotes": False,
                        "footnotes": [],
                        "htmlContent": f"<div class='page' data-page='{current_page}'>{''.join(f'<p>{cp}</p>' for cp in cur_page_paras)}</div>"
                    }
                    ch_pages.append(page_obj)
                    pages.append(page_obj)
                    current_page += 1
                    cur_page_paras = []
                    remaining_lines = budget["maxLinesPerPage"]

                cur_page_paras.append(p)
                remaining_lines -= lines

            if cur_page_paras or not ch_pages:
                is_verso = (current_page % 2 == 0)
                is_start = (current_page == ch_start_page)
                p_text = " ".join(cur_page_paras)
                words = len(p_text.split())

                page_obj = {
                    "pageNumber": current_page,
                    "displayPage": str(current_page),
                    "isVerso": is_verso,
                    "isRecto": not is_verso,
                    "isChapterStart": is_start,
                    "chapterId": ch_id,
                    "chapterTitle": ch_title,
                    "runningHeader": "" if is_start else (book_title if is_verso else ch_title),
                    "runningFooter": "" if is_start else str(current_page),
                    "wordCount": words,
                    "charCount": len(p_text),
                    "hasFootnotes": len(footnotes) > 0,
                    "footnotes": footnotes,
                    "htmlContent": f"<div class='page' data-page='{current_page}'>{''.join(f'<p>{cp}</p>' for cp in cur_page_paras)}</div>"
                }
                ch_pages.append(page_obj)
                pages.append(page_obj)
                current_page += 1

            ch_end_page = current_page - 1
            chapter_map[ch_id] = {
                "startPage": ch_start_page,
                "endPage": ch_end_page,
                "title": ch_title,
                "anchor": f"#page-{ch_start_page}"
            }
            anchor_map[ch_id] = ch_start_page

        manifest = {
            "bookId": book_id,
            "templateId": template_id,
            "settingsHash": cache_key,
            "contentHash": cache_key,
            "totalPages": len(pages),
            "totalWords": sum(p["wordCount"] for p in pages),
            "pages": pages,
            "chapterMap": chapter_map,
            "anchorMap": anchor_map,
        }

        result = {
            "success": True,
            "manifest": manifest,
            "cached": False,
        }
        self._cache[cache_key] = result
        return result


default_pagination_engine = PaginationEngine()
