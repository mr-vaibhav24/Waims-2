import re
import hashlib
from typing import List, Tuple, Dict, NamedTuple

class Fingerprint(NamedTuple):
    hash_val: int
    offset: int
    length: int

def normalize_text_with_map(text: str) -> Tuple[str, List[int]]:
    """
    Normalizes text to lowercase and strips non-alphanumeric chars,
    maintaining a mapping from normalized char index back to original char offset.
    """
    normalized_chars = []
    index_map = []
    
    for orig_idx, ch in enumerate(text):
        if ch.isalnum():
            normalized_chars.append(ch.lower())
            index_map.append(orig_idx)
            
    return "".join(normalized_chars), index_map

def hash_kgram(kgram: str) -> int:
    """Computes a 32-bit integer hash of a k-gram string."""
    h = hashlib.sha256(kgram.encode("utf-8")).digest()
    return int.from_bytes(h[:4], "big")

def winnow(text: str, k: int = 20, w: int = 10) -> List[Fingerprint]:
    """
    Applies the Winnowing algorithm (Schleimer et al., 2003) to generate
    document fingerprints with position offsets.
    
    k: k-gram length (characters)
    w: window size (number of k-grams per window)
    """
    norm_text, index_map = normalize_text_with_map(text)
    n = len(norm_text)
    
    if n < k:
        return []
        
    # 1. Generate k-gram hashes
    hashes = []
    offsets = []
    lengths = []
    
    for i in range(n - k + 1):
        kgram = norm_text[i : i + k]
        h = hash_kgram(kgram)
        hashes.append(h)
        orig_start = index_map[i]
        orig_end = index_map[i + k - 1] + 1
        offsets.append(orig_start)
        lengths.append(orig_end - orig_start)
        
    num_hashes = len(hashes)
    if num_hashes < w:
        # Fewer hashes than window: pick minimum
        min_idx = min(range(num_hashes), key=lambda idx: hashes[idx])
        return [Fingerprint(hashes[min_idx], offsets[min_idx], lengths[min_idx])]
        
    # 2. Slide window of size w, pick min in each window
    fingerprints: List[Fingerprint] = []
    last_min_pos = -1
    
    for i in range(num_hashes - w + 1):
        window_hashes = hashes[i : i + w]
        # In case of tie, pick the rightmost to ensure progress
        min_val = min(window_hashes)
        # Find index in window
        # To match rightmost minimum:
        min_rel_idx = len(window_hashes) - 1 - window_hashes[::-1].index(min_val)
        abs_min_pos = i + min_rel_idx
        
        if abs_min_pos != last_min_pos:
            fingerprints.append(Fingerprint(hashes[abs_min_pos], offsets[abs_min_pos], lengths[abs_min_pos]))
            last_min_pos = abs_min_pos
            
    return fingerprints

class InvertedFingerprintIndex:
    """Inverted index mapping fingerprint hash -> list of (doc_id, offset, length)"""
    def __init__(self):
        self.index: Dict[int, List[Tuple[str, int, int]]] = {}
        self.doc_lengths: Dict[str, int] = {}
        
    def add_document(self, doc_id: str, fingerprints: List[Fingerprint], word_count: int):
        self.doc_lengths[doc_id] = word_count
        for fp in fingerprints:
            if fp.hash_val not in self.index:
                self.index[fp.hash_val] = []
            self.index[fp.hash_val].append((doc_id, fp.offset, fp.length))
            
    def query(self, fingerprints: List[Fingerprint]) -> Dict[str, List[Tuple[Fingerprint, Tuple[int, int]]]]:
        """
        Returns matches per document: doc_id -> list of (query_fp, (source_offset, source_len))
        """
        matches: Dict[str, List[Tuple[Fingerprint, Tuple[int, int]]]] = {}
        for q_fp in fingerprints:
            if q_fp.hash_val in self.index:
                for doc_id, s_offset, s_len in self.index[q_fp.hash_val]:
                    if doc_id not in matches:
                        matches[doc_id] = []
                    matches[doc_id].append((q_fp, (s_offset, s_len)))
        return matches
