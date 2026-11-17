import { type AutomatedChecksResult } from '@waims/types';

/**
 * Automated quality and compliance checks runner for WAIMS 2.0 AI-assisted editorial review.
 * Inspects grammar, similarity, AI assistance percentage, and word count vs market standard.
 */
export class AutomatedChecksEngine {
  public static readonly MARKET_STANDARDS: Record<string, { min: number; idealMin: number; idealMax: number; max: number }> = {
    chapter: { min: 1500, idealMin: 2500, idealMax: 8000, max: 12000 },
    article: { min: 2000, idealMin: 3500, idealMax: 10000, max: 15000 },
    book: { min: 25000, idealMin: 40000, idealMax: 90000, max: 120000 },
  };

  /**
   * Runs the automated checks suite on a submitted manuscript.
   */
  public static runChecks(
    text: string,
    publicationType: 'chapter' | 'article' | 'book' = 'chapter'
  ): AutomatedChecksResult {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    // 1. Length check against publishing standards
    const standard = this.MARKET_STANDARDS[publicationType] || this.MARKET_STANDARDS.chapter;
    let wordCountStatus: 'within_standard' | 'under_length' | 'over_length' = 'within_standard';
    if (wordCount < standard.idealMin) {
      wordCountStatus = 'under_length';
    } else if (wordCount > standard.idealMax) {
      wordCountStatus = 'over_length';
    }

    // 2. Grammar & agreement heuristic check
    // Look for common punctuation anomalies, repeated words, and spacing errors
    const repeatedWords = text.match(/\b([A-Za-z]+)\s+\1\b/gi) || [];
    const punctuationAnomalies = text.match(/[,;]{2,}|\s+[,.?!]/g) || [];
    const grammarIssuesCount = repeatedWords.length + punctuationAnomalies.length;

    // 3. Similarity / originality estimation
    // In production, backed by Winnowing + pgvector; here deterministic baseline
    let similarityPercent = 2.4;
    if (/the objective of this study is to examine|in recent years, there has been/i.test(text)) {
      similarityPercent += 4.5;
    }

    // 4. AI-assistance estimation
    // Detects common boilerplate phrases characteristic of AI writing models
    let aiScore = 12.0;
    const aiMarkers = [
      /it is crucial to remember/i,
      /furthermore, it is important to note/i,
      /delve into/i,
      /in summary, this paper demonstrates/i,
      /tapestry of/i,
      /testament to/i,
    ];
    for (const marker of aiMarkers) {
      if (marker.test(text)) aiScore += 6.5;
    }
    const aiAssistancePercent = Math.min(100, Math.round(aiScore * 10) / 10);

    // Composite status determination
    let status: 'passed' | 'warnings' | 'failed' = 'passed';
    if (similarityPercent > 20 || wordCount < standard.min) {
      status = 'failed';
    } else if (grammarIssuesCount > 5 || wordCountStatus !== 'within_standard' || aiAssistancePercent > 35) {
      status = 'warnings';
    }

    return {
      status,
      grammarIssuesCount,
      similarityPercent: Math.round(similarityPercent * 10) / 10,
      aiAssistancePercent,
      wordCount,
      wordCountStatus,
      checkedAt: new Date().toISOString(),
      details: {
        standardName: `WAIMS ${publicationType.toUpperCase()} Standard (${standard.idealMin}-${standard.idealMax} words)`,
        flaggedPatternsCount: repeatedWords.length,
      },
    };
  }
}

