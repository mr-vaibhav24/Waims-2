import { type DiffChunk } from '@waims/types';

/**
 * High-performance word and line-level text diffing engine for WAIMS 2.0 version history.
 * Uses Longest Common Subsequence (LCS) to compute precise additions, deletions, and unchanged blocks.
 */

/**
 * Splits text into diffable tokens (words, punctuation, whitespace).
 */
export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  // Match word characters, or sequences of whitespace, or punctuation
  const matches = text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]+|\s+/gu);
  return matches || [];
}

/**
 * Splits text into lines for line-based diffing.
 */
export function tokenizeLines(text: string): string[] {
  if (!text) return [];
  const lines = text.split('\n');
  return lines.map((l, i) => (i < lines.length - 1 ? l + '\n' : l));
}

/**
 * Computes LCS table and extracts diff chunks between two token arrays.
 */
export function computeTokenDiff(
  tokensA: string[],
  tokensB: string[]
): {
  chunks: DiffChunk[];
  additionsCount: number;
  deletionsCount: number;
} {
  const n = tokensA.length;
  const m = tokensB.length;

  // For very large documents, optimization: trim common prefix and suffix
  let start = 0;
  while (start < n && start < m && tokensA[start] === tokensB[start]) {
    start++;
  }

  let endA = n - 1;
  let endB = m - 1;
  while (endA >= start && endB >= start && tokensA[endA] === tokensB[endB]) {
    endA--;
    endB--;
  }

  const prefixChunks: DiffChunk[] = [];
  if (start > 0) {
    prefixChunks.push({
      type: 'unchanged',
      text: tokensA.slice(0, start).join(''),
    });
  }

  const suffixChunks: DiffChunk[] = [];
  if (endA < n - 1) {
    suffixChunks.push({
      type: 'unchanged',
      text: tokensA.slice(endA + 1).join(''),
    });
  }

  const subA = tokensA.slice(start, endA + 1);
  const subB = tokensB.slice(start, endB + 1);

  const lenA = subA.length;
  const lenB = subB.length;

  const middleChunks: DiffChunk[] = [];
  let additionsCount = 0;
  let deletionsCount = 0;

  if (lenA === 0 && lenB === 0) {
    // No middle diff
  } else if (lenA === 0) {
    // Everything in B was added
    const text = subB.join('');
    middleChunks.push({ type: 'added', text });
    additionsCount += subB.filter((t) => /\S/.test(t)).length;
  } else if (lenB === 0) {
    // Everything in A was removed
    const text = subA.join('');
    middleChunks.push({ type: 'removed', text });
    deletionsCount += subA.filter((t) => /\S/.test(t)).length;
  } else {
    // LCS matrix computation
    // Limit memory footprint: if matrix is too large (> 4000x4000), fall back to chunked diff
    const matrixLimit = 4000;
    if (lenA > matrixLimit || lenB > matrixLimit) {
      middleChunks.push({ type: 'removed', text: subA.join('') });
      middleChunks.push({ type: 'added', text: subB.join('') });
      deletionsCount += subA.filter((t) => /\S/.test(t)).length;
      additionsCount += subB.filter((t) => /\S/.test(t)).length;
    } else {
      const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
        new Array<number>(lenB + 1).fill(0)
      );

      for (let i = 1; i <= lenA; i++) {
        for (let j = 1; j <= lenB; j++) {
          if (subA[i - 1] === subB[j - 1]) {
            dp[i][j] = dp[i - 1][j - 1] + 1;
          } else {
            dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
          }
        }
      }

      // Backtrack to find LCS
      let i = lenA;
      let j = lenB;
      const rawReversed: DiffChunk[] = [];

      while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && subA[i - 1] === subB[j - 1]) {
          rawReversed.push({ type: 'unchanged', text: subA[i - 1] });
          i--;
          j--;
        } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
          rawReversed.push({ type: 'added', text: subB[j - 1] });
          if (/\S/.test(subB[j - 1])) additionsCount++;
          j--;
        } else if (i > 0) {
          rawReversed.push({ type: 'removed', text: subA[i - 1] });
          if (/\S/.test(subA[i - 1])) deletionsCount++;
          i--;
        }
      }

      rawReversed.reverse();

      // Consolidate adjacent chunks of identical type
      for (const chunk of rawReversed) {
        const last = middleChunks[middleChunks.length - 1];
        if (last && last.type === chunk.type) {
          last.text += chunk.text;
        } else {
          middleChunks.push({ ...chunk });
        }
      }
    }
  }

  // Combine prefix, middle, suffix and consolidate
  const allChunks: DiffChunk[] = [];
  for (const chunk of [...prefixChunks, ...middleChunks, ...suffixChunks]) {
    const last = allChunks[allChunks.length - 1];
    if (last && last.type === chunk.type) {
      last.text += chunk.text;
    } else {
      allChunks.push({ ...chunk });
    }
  }

  return {
    chunks: allChunks,
    additionsCount,
    deletionsCount,
  };
}

/**
 * High-level diff function comparing two text versions word-by-word.
 */
export function computeWordDiff(
  fromText: string,
  toText: string
): {
  chunks: DiffChunk[];
  additionsCount: number;
  deletionsCount: number;
} {
  const tokensA = tokenizeWords(fromText);
  const tokensB = tokenizeWords(toText);
  return computeTokenDiff(tokensA, tokensB);
}

/**
 * Line-level diff function comparing two text versions line-by-line.
 */
export function computeLineDiff(
  fromText: string,
  toText: string
): {
  chunks: DiffChunk[];
  additionsCount: number;
  deletionsCount: number;
} {
  const linesA = tokenizeLines(fromText);
  const linesB = tokenizeLines(toText);
  return computeTokenDiff(linesA, linesB);
}
