import crypto from 'crypto';

export const BGE_M3_DIMENSION = 1024;

/**
 * Common English and Hindi stopwords to attenuate in sparse lexical weighting
 */
const STOPWORDS = new Set([
  // English
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'could', 'did',
  'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has', 'have',
  'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into',
  'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'of', 'off',
  'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same',
  'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves',
  'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very',
  'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your',
  // Hindi
  'का', 'के', 'की', 'को', 'में', 'से', 'पर', 'ने', 'है', 'हैं', 'था', 'थी', 'थे', 'और', 'या', 'तो', 'भी',
  'ही', 'हो', 'हुए', 'किया', 'गया', 'गए', 'गई', 'कर', 'रहा', 'रही', 'रहे', 'इस', 'उस', 'यह', 'वह', 'जो',
  'एक', 'दो', 'कुछ', 'सब', 'सभी', 'अपने', 'अपनी', 'अपना', 'द्वारा', 'तथा', 'एवं', 'अथवा', 'लिए', 'साथ'
]);

/**
 * Compute reproducible dense vector representation for a token using block salting.
 * Generates 1024 distinct orthogonal dimensions across 32 SHA-256 blocks.
 */
function tokenToVector(token: string, dim: number): number[] {
  const clean = token.toLowerCase().trim();
  const vec = new Array(dim);
  const blocks = Math.ceil(dim / 32);

  for (let b = 0; b < blocks; b++) {
    const hash = crypto.createHash('sha256').update(`${clean}_block_${b}`).digest();
    for (let i = 0; i < 32 && (b * 32 + i) < dim; i++) {
      const idx = b * 32 + i;
      const byte = hash[i];
      const sign = (hash[(i + 7) % 32] & 1) === 1 ? 1 : -1;
      vec[idx] = ((byte / 127.5) - 1.0) * sign;
    }
  }
  return vec;
}

/**
 * Tokenize string into meaningful words for English and Devanagari.
 */
export function tokenizeText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/[A-Za-z0-9]+|[\u0900-\u0963\u0970-\u097F]+/g);
  return matches ? matches.map(w => w.toLowerCase()) : [];
}

/**
 * Generates normalized dense embedding vector (simulating self-hosted BGE-M3 dense pooling).
 * Embeds both word-level semantics and char-trigram subwords to handle Hindi inflections and English morphology.
 */
export function computeDenseEmbedding(text: string, dim: number = BGE_M3_DIMENSION): number[] {
  const tokens = tokenizeText(text);
  if (tokens.length === 0) {
    return new Array(dim).fill(0);
  }

  const accum = new Array(dim).fill(0);

  // 1. Word-level embedding with frequency weighting
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const isStop = STOPWORDS.has(token);
    const weight = isStop ? 0.2 : 1.0;
    const tokenVec = tokenToVector(token, dim);

    for (let d = 0; d < dim; d++) {
      accum[d] += tokenVec[d] * weight;
    }

    // 2. Bigrams for phrases (e.g. "artificial intelligence", "वैदिक गणित")
    if (i < tokens.length - 1) {
      const bigram = `${token}_${tokens[i + 1]}`;
      const biVec = tokenToVector(bigram, dim);
      for (let d = 0; d < dim; d++) {
        accum[d] += biVec[d] * 0.7;
      }
    }

    // 3. Subword char trigrams for morphologically rich Hindi or English
    if (token.length >= 3 && !isStop) {
      for (let c = 0; c <= token.length - 3; c++) {
        const sub = token.slice(c, c + 3);
        const subVec = tokenToVector(`##${sub}`, dim);
        for (let d = 0; d < dim; d++) {
          accum[d] += subVec[d] * 0.25;
        }
      }
    }
  }

  // Unit vector L2 normalization
  let sumSq = 0;
  for (let d = 0; d < dim; d++) {
    sumSq += accum[d] * accum[d];
  }

  const norm = Math.sqrt(sumSq);
  if (norm > 1e-9) {
    for (let d = 0; d < dim; d++) {
      accum[d] = accum[d] / norm;
    }
  }

  return accum;
}

/**
 * Generates sparse lexical token weights (simulating BGE-M3 sparse/lexical representation).
 * Computes BM25-style sublinear term frequency weights with stopword attenuation.
 */
export function computeSparseWeights(text: string): Record<string, number> {
  const tokens = tokenizeText(text);
  const counts: Record<string, number> = {};

  for (const token of tokens) {
    counts[token] = (counts[token] || 0) + 1;
  }

  const sparse: Record<string, number> = {};
  for (const [token, count] of Object.entries(counts)) {
    const isStop = STOPWORDS.has(token);
    if (isStop && count < 2) continue;

    const tf = 1 + Math.log(count);
    const idfWeight = isStop ? 0.2 : 1.0;
    sparse[token] = parseFloat((tf * idfWeight).toFixed(3));
  }

  return sparse;
}

/**
 * Cosine similarity between two unit-normalized vectors.
 */
export function cosineSimilarity(v1: number[], v2: number[]): number {
  if (!v1 || !v2 || v1.length !== v2.length || v1.length === 0) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < v1.length; i++) {
    dot += v1[i] * v2[i];
    normA += v1[i] * v1[i];
    normB += v2[i] * v2[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom < 1e-9) return 0;
  const sim = dot / denom;
  return Math.max(0, Math.min(1, sim));
}

/**
 * Sparse BM25 / dot product similarity between two lexical weight maps.
 */
export function sparseLexicalSimilarity(w1: Record<string, number>, w2: Record<string, number>): number {
  let score = 0;
  for (const [term, weight1] of Object.entries(w1)) {
    if (term in w2) {
      score += weight1 * w2[term];
    }
  }
  return score;
}
