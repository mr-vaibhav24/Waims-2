import re
import uuid
from typing import List, Dict, Optional

def build_contextual_header(
    book_title: str,
    author_name: str,
    hindi_title: Optional[str] = None,
    chapter_number: Optional[int] = None,
    chapter_title: Optional[str] = None,
    section_title: Optional[str] = None,
    language: str = "en",
) -> str:
    """
    Generates an Anthropic-style contextual retrieval header.
    Embeds global document hierarchy into the chunk text for accurate vector embeddings.
    """
    is_hindi = language == "hi" or bool(re.search(r"[\u0900-\u097F]", book_title)) or bool(hindi_title)
    title_display = f"{book_title} ({hindi_title})" if hindi_title else book_title

    if is_hindi:
        ch_part = (
            f"अध्याय {chapter_number}: {chapter_title or 'मुख्य भाग'}"
            if chapter_number
            else (f"अध्याय: {chapter_title}" if chapter_title else "")
        )
        sec_part = f" | अनुभाग: \"{section_title}\"" if section_title else ""
        ch_str = f" | {ch_part}" if ch_part else ""
        return f"[पुस्तक: \"{title_display}\"{ch_str} | लेखक: {author_name}{sec_part}]"

    ch_part = (
        f"Chapter {chapter_number}: {chapter_title or 'General'}"
        if chapter_number
        else (f"Chapter: {chapter_title}" if chapter_title else "")
    )
    sec_part = f" | Section: \"{section_title}\"" if section_title else ""
    ch_str = f" | {ch_part}" if ch_part else ""
    return f"[Book: \"{book_title}\"{ch_str} | Author: {author_name}{sec_part}]"


def chunk_document(
    entity_id: str,
    book_id: str,
    book_title: str,
    author_id: str,
    author_name: str,
    content: str,
    hindi_title: Optional[str] = None,
    entity_type: str = "chapter",
    chapter_id: Optional[str] = None,
    chapter_number: Optional[int] = None,
    chapter_title: Optional[str] = None,
    section_title: Optional[str] = None,
    language: str = "en",
    access_level: str = "free",
    ai_opt_in: bool = True,
    start_page: int = 1,
    max_words_per_chunk: int = 350,
    overlap_words: int = 50,
) -> List[Dict]:
    """
    Section-based chunking with contextual retrieval headers.
    Splits text by markdown sections and paragraphs while preserving Devanagari punctuation.
    """
    if not content or not content.strip():
        return []

    # Split by markdown headers
    raw_sections = re.split(r"(?=\n#{1,3}\s+)", content)
    chunks = []
    chunk_index = 0
    running_word_count = 0

    for raw_sec in raw_sections:
        trimmed_sec = raw_sec.strip()
        if not trimmed_sec:
            continue

        current_sec_title = section_title
        sec_body = trimmed_sec
        header_match = re.search(r"^#{1,3}\s+(.+)$", trimmed_sec, re.MULTILINE)
        if header_match:
            current_sec_title = header_match.group(1).strip()
            sec_body = re.sub(r"^#{1,3}\s+.+$", "", trimmed_sec, count=1, flags=re.MULTILINE).strip()

        if not sec_body:
            continue

        paragraphs = [p.strip() for p in re.split(r"\n\s*\n", sec_body) if p.strip()]
        current_words = []

        def flush_chunk():
            nonlocal chunk_index, running_word_count, current_words
            if not current_words:
                return

            chunk_text = " ".join(current_words)
            words_len = len(current_words)

            header = build_contextual_header(
                book_title=book_title,
                hindi_title=hindi_title,
                author_name=author_name,
                chapter_number=chapter_number,
                chapter_title=chapter_title,
                section_title=current_sec_title,
                language=language,
            )

            full_text = f"{header}\n\n{chunk_text}"
            page_estimate = start_page + (running_word_count // 250)

            chunks.append({
                "id": str(uuid.uuid4()),
                "entity_type": entity_type,
                "entity_id": entity_id,
                "book_id": book_id,
                "book_title": book_title,
                "chapter_id": chapter_id,
                "chapter_title": chapter_title,
                "author_id": author_id,
                "author_name": author_name,
                "language": language,
                "chunk_index": chunk_index,
                "page_number": page_estimate,
                "section_title": current_sec_title,
                "content": chunk_text,
                "context_header": header,
                "full_text": full_text,
                "access_level": access_level,
                "ai_opt_in": ai_opt_in,
            })

            chunk_index += 1
            running_word_count += words_len

            if overlap_words > 0 and len(current_words) > overlap_words:
                current_words = current_words[-overlap_words:]
            else:
                current_words = []

        for para in paragraphs:
            para_words = para.split()
            if len(current_words) + len(para_words) > max_words_per_chunk and len(current_words) >= 60:
                flush_chunk()

            if len(para_words) > max_words_per_chunk:
                # Split long paragraphs by sentence boundaries (.!?, and Devanagari । ॥)
                sentences = re.split(r"(?<=[.!?।॥])\s+", para)
                for sentence in sentences:
                    sent_words = sentence.split()
                    if len(current_words) + len(sent_words) > max_words_per_chunk and len(current_words) >= 60:
                        flush_chunk()
                    current_words.extend(sent_words)
            else:
                current_words.extend(para_words)

        if current_words:
            flush_chunk()

    return chunks

