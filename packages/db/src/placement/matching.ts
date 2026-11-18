import {
  type PlacementRecommendationRequest,
  type BookPlacementRecommendation,
  type SectionAvailability,
} from '@waims/types';
import { defaultBlankBookStore, BlankBookStore } from '../blank-books/store';

export class MatchingEngine {
  constructor(private bookStore: BlankBookStore = defaultBlankBookStore) {}

  /**
   * Evaluates and ranks thematic blank books for placement of a manuscript chapter.
   */
  public recommendBooks(req: PlacementRecommendationRequest): BookPlacementRecommendation[] {
    const books = this.bookStore.listBooks();
    const recommendations: BookPlacementRecommendation[] = [];

    const manuscriptTokens = this.tokenize([
      req.title,
      ...(req.topicKeywords || []),
      req.stream,
    ]);

    for (const book of books) {
      // 1. Stream match calculation (Max 40 points)
      let streamMatch = false;
      let streamScore = 0;
      if (book.stream === req.stream) {
        streamMatch = true;
        streamScore = 40;
      } else if (book.stream === 'interdisciplinary') {
        streamMatch = true;
        streamScore = 30; // Interdisciplinary accommodates all streams
      } else {
        streamScore = 0;
      }

      // 2. Keyword overlap calculation (Max 30 points)
      const bookTokens = this.tokenize([
        book.theme,
        book.title,
        book.introPage.scopeCoverage,
        book.introPage.promotes,
        book.introPage.includes,
        ...book.sections.map((s) => s.title),
      ]);

      const commonTokens = manuscriptTokens.filter((t) => bookTokens.includes(t));
      const uniqueCommon = Array.from(new Set(commonTokens));
      const overlapRatio =
        manuscriptTokens.length > 0 ? uniqueCommon.length / Math.max(3, manuscriptTokens.length) : 0;
      const keywordScore = Math.min(30, Math.round(overlapRatio * 30 * 2.5));

      // 3. Language match calculation (Max 15 points)
      let languageMatch = false;
      let languageScore = 0;
      if (book.language === req.language || book.language === 'bilingual') {
        languageMatch = true;
        languageScore = 15;
      } else {
        languageScore = 0;
      }

      // 4. Geography match calculation (Max 15 points)
      let geographyMatch = false;
      let geographyScore = 0;
      if (
        book.targetGeography === 'Global' ||
        book.targetGeography.toLowerCase().includes(req.targetGeography.toLowerCase()) ||
        req.targetGeography.toLowerCase().includes(book.targetGeography.toLowerCase())
      ) {
        geographyMatch = true;
        geographyScore = 15;
      } else {
        geographyScore = 5;
      }

      const matchScore = Math.min(100, streamScore + keywordScore + languageScore + geographyScore);

      // 5. Eligibility & Capacity Check (OWASP A06: strict quality gate)
      const ineligibilityReasons: string[] = [];

      // Security check: minimum Qrate score must be met (money alone cannot buy placement)
      if (req.qrateScore < book.minQrateScore) {
        ineligibilityReasons.push(
          `Qrate score (${req.qrateScore}) does not meet the minimum requirement of ${book.minQrateScore} for this volume`
        );
      }

      // Status check: launched or full books cannot accept submissions
      if (book.status === 'launched') {
        ineligibilityReasons.push('Volume has already launched and is closed to new placements');
      } else if (book.status === 'full' || book.remainingPages < req.estimatedPages) {
        ineligibilityReasons.push(
          `Insufficient volume capacity: requested ${req.estimatedPages} pages, but only ${book.remainingPages} pages remaining`
        );
      }

      // Check section availability
      const sections: SectionAvailability[] = book.sections.map((sec) => {
        const remaining = Math.max(0, sec.allocatedPages - sec.usedPages);
        return {
          id: sec.id,
          title: sec.title,
          allocatedPages: sec.allocatedPages,
          usedPages: sec.usedPages,
          remainingPages: remaining,
          hasSpace: remaining >= req.estimatedPages,
        };
      });

      const isEligible = ineligibilityReasons.length === 0;

      recommendations.push({
        bookId: book.id,
        title: book.title,
        theme: book.theme,
        slug: book.slug,
        stream: book.stream,
        language: book.language,
        minQrateScore: book.minQrateScore,
        authorQrateScore: req.qrateScore,
        capacityPages: book.capacityPages,
        usedPages: book.usedPages,
        reservedPages: book.reservedPages,
        remainingPages: book.remainingPages,
        percentFull: book.percentFull,
        acceptanceRatePercent: book.acceptanceRatePercent,
        priceInr: book.priceInr,
        priceUsd: book.priceUsd,
        targetGeography: book.targetGeography,
        sections,
        isEligible,
        ineligibilityReasons,
        matchScore,
        matchDetails: {
          streamMatch,
          keywordMatches: uniqueCommon,
          languageMatch,
          geographyMatch,
        },
      });
    }

    // Sort: Eligible first by matchScore desc; then Ineligible by matchScore desc
    return recommendations.sort((a, b) => {
      if (a.isEligible && !b.isEligible) return -1;
      if (!a.isEligible && b.isEligible) return 1;
      return b.matchScore - a.matchScore;
    });
  }

  private tokenize(phrases: string[]): string[] {
    const stopwords = new Set([
      'the', 'and', 'for', 'with', 'about', 'from', 'this', 'that', 'into', 'over', 'under',
      'in', 'on', 'at', 'by', 'an', 'a', 'of', 'to', 'is', 'are', 'vol', 'volume', 'part',
    ]);

    const words: string[] = [];
    for (const phrase of phrases) {
      if (!phrase) continue;
      const cleaned = phrase
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/);
      for (const w of cleaned) {
        if (w.length >= 3 && !stopwords.has(w)) {
          words.push(w);
        }
      }
    }
    return words;
  }
}

export const defaultMatchingEngine = new MatchingEngine();
