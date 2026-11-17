import re
import uuid
from datetime import datetime, timezone
from typing import List, Dict, Optional, Tuple

from .winnowing import winnow, InvertedFingerprintIndex, Fingerprint
from .embeddings import EmbeddingCorpusIndex

# Citation patterns: e.g. [1], [1, 2], [1-3], (Smith et al., 2020), (Doe, 2019; Roe, 2021)
CITATION_REGEX = re.compile(
    r'(\[[0-9]+(?:[\s,\-–]+[0-9]+)*\]|\([A-Z][a-zA-Z\s\.,]+(?:et al\.?)?,?\s*[0-9]{4}[a-z]?(?:;[^\)]+)?\))'
)

def split_into_sentences_with_offsets(text: str) -> List[Tuple[str, int, int]]:
    """Splits text into sentences while tracking start and end character offsets."""
    sentences = []
    # Match sentences ending with . ! ? followed by space or end of text
    for match in re.finditer(r'([^.!?]+[.!?]*)', text):
        raw = match.group(0)
        stripped = raw.strip()
        if stripped:
            start = match.start() + (len(raw) - len(raw.lstrip()))
            end = start + len(stripped)
            sentences.append((stripped, start, end))
    return sentences

class SimilarityEngine:
    def __init__(self, kgram_size: int = 20, window_size: int = 10):
        self.kgram_size = kgram_size
        self.window_size = window_size
        self.fp_index = InvertedFingerprintIndex()
        self.emb_index = EmbeddingCorpusIndex(threshold=0.85)
        self.document_metadata: Dict[str, Dict] = {}
        
    def index_document(self, doc_id: str, title: str, text: str, author: Optional[str] = None):
        """Indexes a document into both winnowing fingerprint and semantic embedding indices."""
        word_count = len(text.split())
        self.document_metadata[doc_id] = {
            "title": title,
            "author": author or "Unknown Author",
            "word_count": word_count,
            "indexed_at": datetime.now(timezone.utc).isoformat()
        }
        
        # 1. Winnowing index
        fps = winnow(text, k=self.kgram_size, w=self.window_size)
        self.fp_index.add_document(doc_id, fps, word_count)
        
        # 2. Embedding index
        sentences = split_into_sentences_with_offsets(text)
        self.emb_index.add_document_chunks(doc_id, title, sentences)

    def check_document(
        self,
        doc_id: str,
        title: str,
        text: str,
        author_id: Optional[str] = None,
        min_span_chars: int = 30
    ) -> Dict:
        """
        Runs comprehensive similarity analysis against the corpus.
        Returns complete SimilarityReport dictionary.
        """
        words = text.split()
        total_words = len(words)
        if total_words == 0:
            return self._empty_report(doc_id, title, author_id)
            
        # 1. Compute query fingerprints
        query_fps = winnow(text, k=self.kgram_size, w=self.window_size)
        matches = self.fp_index.query(query_fps)
        
        # Exclude self-matches
        matches.pop(doc_id, None)
        
        # 2. Group and coalesce matching spans
        matched_passages = []
        matched_char_mask = [False] * len(text)
        sources_map: Dict[str, Dict] = {}
        
        # Exact/winnowing matches
        for source_id, match_list in matches.items():
            meta = self.document_metadata.get(source_id, {"title": source_id, "author": "WAIMS Author"})
            
            # Sort matches by offset in query doc
            sorted_matches = sorted(match_list, key=lambda x: x[0].offset)
            
            # Coalesce adjacent/overlapping matches
            cur_start = None
            cur_end = None
            
            for q_fp, (s_offset, s_len) in sorted_matches:
                q_start = q_fp.offset
                q_end = q_start + q_fp.length
                
                if cur_start is None:
                    cur_start = q_start
                    cur_end = q_end
                elif q_start <= cur_end + 15: # allow small token gap for continuous passage
                    cur_end = max(cur_end, q_end)
                else:
                    # Flush passage if it meets min length
                    if cur_end - cur_start >= min_span_chars:
                        span_text = text[cur_start:cur_end]
                        matched_passages.append({
                            "sourceId": source_id,
                            "sourceTitle": meta["title"],
                            "sourceAuthor": meta.get("author"),
                            "startOffset": cur_start,
                            "endOffset": cur_end,
                            "matchedText": span_text,
                            "similarityScore": 1.0,
                            "matchType": "exact"
                        })
                        for idx in range(cur_start, cur_end):
                            matched_char_mask[idx] = True
                    cur_start = q_start
                    cur_end = q_end
                    
            if cur_start is not None and cur_end - cur_start >= min_span_chars:
                span_text = text[cur_start:cur_end]
                matched_passages.append({
                    "sourceId": source_id,
                    "sourceTitle": meta["title"],
                    "sourceAuthor": meta.get("author"),
                    "startOffset": cur_start,
                    "endOffset": cur_end,
                    "matchedText": span_text,
                    "similarityScore": 1.0,
                    "matchType": "exact"
                })
                for idx in range(cur_start, cur_end):
                    matched_char_mask[idx] = True
                    
        # 3. Semantic Paraphrase Check on Unmatched Sentences
        sentences = split_into_sentences_with_offsets(text)
        for s_text, s_start, s_end in sentences:
            # Check if already covered by exact match
            already_covered = any(matched_char_mask[idx] for idx in range(s_start, min(s_end, len(matched_char_mask))))
            if not already_covered:
                emb_matches = self.emb_index.query_chunk(s_text)
                for em in emb_matches:
                    if em["doc_id"] != doc_id:
                        matched_passages.append({
                            "sourceId": em["doc_id"],
                            "sourceTitle": em["title"],
                            "sourceAuthor": self.document_metadata.get(em["doc_id"], {}).get("author"),
                            "startOffset": s_start,
                            "endOffset": s_end,
                            "matchedText": s_text,
                            "sourceMatchedText": em["source_text"],
                            "similarityScore": em["similarity"],
                            "matchType": "paraphrase"
                        })
                        for idx in range(s_start, s_end):
                            matched_char_mask[idx] = True
                        break # count highest match per sentence
                        
        # 4. Citation Masking: do not penalize properly cited block quotes
        for cit_match in CITATION_REGEX.finditer(text):
            # Unmask citation references themselves
            c_start, c_end = cit_match.span()
            for idx in range(c_start, c_end):
                matched_char_mask[idx] = False

        # 5. Compute Word Counts and Percentage
        matched_char_count = sum(1 for c in matched_char_mask if c)
        text_char_count = max(1, len(text.replace(" ", "")))
        similarity_pct = round((matched_char_count / text_char_count) * 100, 1)
        similarity_pct = min(100.0, max(0.0, similarity_pct))
        
        matched_words = int(total_words * (similarity_pct / 100.0))
        
        # 6. Build Sources Summary
        for p in matched_passages:
            sid = p["sourceId"]
            if sid not in sources_map:
                sources_map[sid] = {
                    "sourceId": sid,
                    "title": p["sourceTitle"],
                    "author": p.get("sourceAuthor"),
                    "passagesCount": 0,
                    "matchedChars": 0,
                    "isInternalCorpus": True
                }
            sources_map[sid]["passagesCount"] += 1
            sources_map[sid]["matchedChars"] += (p["endOffset"] - p["startOffset"])
            
        sources_list = []
        for sid, sdata in sources_map.items():
            pct = round((sdata["matchedChars"] / text_char_count) * 100, 1)
            sources_list.append({
                "sourceId": sdata["sourceId"],
                "title": sdata["title"],
                "author": sdata.get("author"),
                "matchPercentage": min(100.0, pct),
                "passagesCount": sdata["passagesCount"],
                "isInternalCorpus": True
            })
            
        sources_list.sort(key=lambda s: s["matchPercentage"], reverse=True)
        
        # 7. Severity determination
        if similarity_pct < 15.0:
            severity = "clean"
            summary = "Clear: low similarity score within acceptable scholarly threshold (common technical terminology & masked citations)."
        elif similarity_pct <= 25.0:
            severity = "low"
            summary = "Low: contains minor overlapping passages with indexed corpus. Verify attribution and citations."
        elif similarity_pct <= 40.0:
            severity = "moderate"
            summary = "Moderate: noticeable overlap detected across multiple paragraphs. Editorial review recommended."
        else:
            severity = "high"
            summary = "High: significant verbatim or paraphrased content matches existing catalog publications. Requires editorial investigation."

        return {
            "reportId": str(uuid.uuid4()),
            "documentId": doc_id,
            "documentTitle": title,
            "authorId": author_id,
            "checkedAt": datetime.now(timezone.utc).isoformat(),
            "totalWords": total_words,
            "matchedWords": matched_words,
            "overallSimilarityPct": similarity_pct,
            "severity": severity,
            "summary": summary,
            "sources": sources_list,
            "matchedPassages": matched_passages,
            "engine": {
                "winnowingWindow": self.window_size,
                "kgramSize": self.kgram_size,
                "embeddingModel": "BGE-M3",
                "corpusSizeChecked": len(self.document_metadata)
            }
        }

    def _empty_report(self, doc_id: str, title: str, author_id: Optional[str]) -> Dict:
        return {
            "reportId": str(uuid.uuid4()),
            "documentId": doc_id,
            "documentTitle": title,
            "authorId": author_id,
            "checkedAt": datetime.now(timezone.utc).isoformat(),
            "totalWords": 0,
            "matchedWords": 0,
            "overallSimilarityPct": 0.0,
            "severity": "clean",
            "summary": "Document is empty.",
            "sources": [],
            "matchedPassages": [],
            "engine": {
                "winnowingWindow": self.window_size,
                "kgramSize": self.kgram_size,
                "embeddingModel": "BGE-M3",
                "corpusSizeChecked": len(self.document_metadata)
            }
        }

default_similarity_engine = SimilarityEngine()
