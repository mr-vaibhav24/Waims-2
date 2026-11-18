import math
import hashlib
import re
from typing import List, Dict

BGE_M3_DIMENSION = 1024

STOPWORDS = {
    # English
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "as", "at",
    "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "could", "did",
    "do", "does", "doing", "down", "during", "each", "few", "for", "from", "further", "had", "has", "have",
    "having", "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if", "in", "into",
    "is", "it", "its", "itself", "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "of", "off",
    "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same",
    "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them", "themselves",
    "then", "there", "these", "they", "this", "those", "through", "to", "too", "under", "until", "up", "very",
    "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom", "why", "with", "would", "you", "your",
    # Hindi
    "का", "के", "की", "को", "में", "से", "पर", "ने", "है", "हैं", "था", "थी", "थे", "और", "या", "तो", "भी",
    "ही", "हो", "हुए", "किया", "गया", "गए", "गई", "कर", "रहा", "रही", "रहे", "इस", "उस", "यह", "वह", "जो",
    "एक", "दो", "कुछ", "सब", "सभी", "अपने", "अपनी", "अपना", "द्वारा", "तथा", "एवं", "अथवा", "लिए", "साथ"
}


def tokenize_text(text: str) -> List[str]:
    """Tokenize string into Latin and Devanagari word tokens."""
    if not text:
        return []
    matches = re.findall(r"[A-Za-z0-9]+|[\u0900-\u0963\u0970-\u097F]+", text)
    return [w.lower() for w in matches]


def token_to_vector(token: str, dim: int) -> List[float]:
    """Compute reproducible dense vector representation for a token using block-salted SHA-256."""
    clean = token.lower().strip()
    vec = []
    blocks = (dim + 31) // 32
    for b in range(blocks):
        h = hashlib.sha256(f"{clean}_block_{b}".encode("utf-8")).digest()
        for i in range(32):
            if len(vec) < dim:
                vec.append((h[i] - 128) / 128.0)
    return vec


def compute_dense_embedding(text: str, dim: int = BGE_M3_DIMENSION) -> List[float]:
    """
    Computes normalized dense embedding vector (simulating BGE-M3 dense pooling).
    Embeds both word-level tokens and char-trigram subwords to support English and Hindi morphology.
    """
    tokens = tokenize_text(text)
    if not tokens:
        return [0.0] * dim

    accum = [0.0] * dim

    for i, token in enumerate(tokens):
        is_stop = token in STOPWORDS
        weight = 0.2 if is_stop else 1.0
        token_vec = token_to_vector(token, dim)

        for d in range(dim):
            accum[d] += token_vec[d] * weight

        # Bigrams
        if i < len(tokens) - 1:
            bigram = f"{token}_{tokens[i + 1]}"
            bi_vec = token_to_vector(bigram, dim)
            for d in range(dim):
                accum[d] += bi_vec[d] * 0.7

        # Subword char trigrams
        if len(token) >= 3 and not is_stop:
            for c in range(len(token) - 2):
                sub = token[c:c + 3]
                sub_vec = token_to_vector(f"##{sub}", dim)
                for d in range(dim):
                    accum[d] += sub_vec[d] * 0.25

    sum_sq = sum(x * x for x in accum)
    norm = math.sqrt(sum_sq)
    if norm > 1e-9:
        accum = [x / norm for x in accum]

    return accum


def compute_sparse_weights(text: str) -> Dict[str, float]:
    """
    Computes sparse lexical token weights (simulating BGE-M3 sparse/lexical representation).
    Sublinear term frequency weights: 1 + ln(count) with stopword attenuation.
    """
    tokens = tokenize_text(text)
    counts: Dict[str, int] = {}
    for t in tokens:
        counts[t] = counts.get(t, 0) + 1

    sparse: Dict[str, float] = {}
    for token, count in counts.items():
        is_stop = token in STOPWORDS
        if is_stop and count < 2:
            continue
        tf = 1.0 + math.log(count)
        idf_weight = 0.2 if is_stop else 1.0
        sparse[token] = round(tf * idf_weight, 3)

    return sparse


def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Computes cosine similarity between two unit vectors."""
    if not v1 or not v2 or len(v1) != len(v2):
        return 0.0

    dot = sum(a * b for a, b in zip(v1, v2))
    norm_a = sum(a * a for a in v1)
    norm_b = sum(b * b for b in v2)

    denom = math.sqrt(norm_a) * math.sqrt(norm_b)
    if denom < 1e-9:
        return 0.0

    sim = dot / denom
    return max(0.0, min(1.0, sim))


def sparse_lexical_similarity(w1: Dict[str, float], w2: Dict[str, float]) -> float:
    """Computes dot product of sparse lexical weight dictionaries."""
    score = 0.0
    for term, weight in w1.items():
        if term in w2:
            score += weight * w2[term]
    return score

