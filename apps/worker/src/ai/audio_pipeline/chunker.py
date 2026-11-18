import re
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class TextChunk(BaseModel):
    chunk_id: str
    chapter_id: str
    chunk_index: int
    text: str
    char_count: int
    sentence_count: int
    is_paragraph_end: bool = False

class BilingualChunker:
    """
    Sentence-boundary-aware text chunker supporting English and Hindi (Devanagari).
    Preserves abbreviations, honorifics, numbers, and respects Devanagari danda (। / ॥).
    """

    ENGLISH_ABBREVIATIONS = [
        r"dr\.", r"prof\.", r"mr\.", r"mrs\.", r"ms\.", r"jr\.", r"sr\.",
        r"i\.e\.", r"e\.g\.", r"vs\.", r"etc\.", r"vol\.", r"no\.", r"fig\.",
        r"al\.", r"inc\.", r"ltd\.", r"co\.", r"dept\.", r"univ\."
    ]

    HINDI_ABBREVIATIONS = [
        r"डॉ\.", r"प्रो\.", r"श्री\.", r"पं\.", r"सं\.", r"इ\."
    ]

    def __init__(self, max_chunk_chars: int = 400):
        self.max_chunk_chars = max_chunk_chars

    def split_into_sentences(self, text: str, language: str = "en") -> List[str]:
        """
        Splits a text paragraph into grammatically complete sentences.
        Supports English (. ? ! ;) and Hindi (। ॥ ? !).
        """
        text = text.strip()
        if not text:
            return []

        # Placeholder replacement for protected abbreviations
        placeholders: Dict[str, str] = {}
        counter = 0

        # Protect decimal numbers (e.g. 3.14, 99.99)
        def replace_decimal(match):
            nonlocal counter
            key = f"__DECIMAL_{counter}__"
            counter += 1
            placeholders[key] = match.group(0)
            return key

        processed_text = re.sub(r"\b\d+\.\d+\b", replace_decimal, text)

        # Protect abbreviations
        abbr_list = self.ENGLISH_ABBREVIATIONS + (self.HINDI_ABBREVIATIONS if language == "hi" else [])
        for pattern in abbr_list:
            def replace_abbr(match):
                nonlocal counter
                key = f"__ABBR_{counter}__"
                counter += 1
                placeholders[key] = match.group(0)
                return key

            processed_text = re.sub(pattern, replace_abbr, processed_text, flags=re.IGNORECASE)

        # Sentence split regex:
        # Matches periods, exclamation marks, question marks, semicolons, and Hindi dandas (।, ॥)
        # followed by whitespace or end of string.
        split_pattern = r"(?<=[.!?;\u0964\u0965])\s+"
        raw_sentences = re.split(split_pattern, processed_text)

        # Restore placeholders
        sentences: List[str] = []
        for s in raw_sentences:
            s_clean = s.strip()
            if not s_clean:
                continue
            for key, original in placeholders.items():
                s_clean = s_clean.replace(key, original)
            sentences.append(s_clean)

        return sentences

    def chunk_chapter(
        self,
        chapter_id: str,
        paragraphs: List[str],
        language: str = "en"
    ) -> List[TextChunk]:
        """
        Groups paragraphs and sentences into TTS-sized chunks under max_chunk_chars.
        Never splits across mid-sentence unless a single sentence exceeds the hard limit.
        """
        chunks: List[TextChunk] = []
        chunk_idx = 0

        for p_idx, paragraph in enumerate(paragraphs):
            is_last_paragraph = (p_idx == len(paragraphs) - 1)
            sentences = self.split_into_sentences(paragraph, language=language)
            if not sentences:
                continue

            current_chunk_sentences: List[str] = []
            current_len = 0

            for s in sentences:
                s_len = len(s)

                # If sentence alone exceeds max_chunk_chars, split on commas or spaces
                if s_len > self.max_chunk_chars:
                    if current_chunk_sentences:
                        text_joined = " ".join(current_chunk_sentences)
                        chunks.append(TextChunk(
                            chunk_id=f"{chapter_id}-c{chunk_idx}",
                            chapter_id=chapter_id,
                            chunk_index=chunk_idx,
                            text=text_joined,
                            char_count=len(text_joined),
                            sentence_count=len(current_chunk_sentences),
                            is_paragraph_end=False
                        ))
                        chunk_idx += 1
                        current_chunk_sentences = []
                        current_len = 0

                    sub_parts = self._split_long_sentence(s, self.max_chunk_chars)
                    for part in sub_parts:
                        chunks.append(TextChunk(
                            chunk_id=f"{chapter_id}-c{chunk_idx}",
                            chapter_id=chapter_id,
                            chunk_index=chunk_idx,
                            text=part,
                            char_count=len(part),
                            sentence_count=1,
                            is_paragraph_end=False
                        ))
                        chunk_idx += 1
                    continue

                if current_len + s_len + 1 <= self.max_chunk_chars:
                    current_chunk_sentences.append(s)
                    current_len += s_len + 1
                else:
                    text_joined = " ".join(current_chunk_sentences)
                    chunks.append(TextChunk(
                        chunk_id=f"{chapter_id}-c{chunk_idx}",
                        chapter_id=chapter_id,
                        chunk_index=chunk_idx,
                        text=text_joined,
                        char_count=len(text_joined),
                        sentence_count=len(current_chunk_sentences),
                        is_paragraph_end=False
                    ))
                    chunk_idx += 1
                    current_chunk_sentences = [s]
                    current_len = s_len

            if current_chunk_sentences:
                text_joined = " ".join(current_chunk_sentences)
                chunks.append(TextChunk(
                    chunk_id=f"{chapter_id}-c{chunk_idx}",
                    chapter_id=chapter_id,
                    chunk_index=chunk_idx,
                    text=text_joined,
                    char_count=len(text_joined),
                    sentence_count=len(current_chunk_sentences),
                    is_paragraph_end=True
                ))
                chunk_idx += 1

        return chunks

    def _split_long_sentence(self, sentence: str, limit: int) -> List[str]:
        words = sentence.split()
        sub_chunks: List[str] = []
        current_words: List[str] = []
        current_len = 0

        for w in words:
            if current_len + len(w) + 1 <= limit:
                current_words.append(w)
                current_len += len(w) + 1
            else:
                if current_words:
                    sub_chunks.append(" ".join(current_words))
                current_words = [w]
                current_len = len(w)

        if current_words:
            sub_chunks.append(" ".join(current_words))

        return sub_chunks
