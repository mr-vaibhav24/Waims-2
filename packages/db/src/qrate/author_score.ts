import {
  type AuthorRollingScore,
  type QrateCardData,
} from '@waims/types';
import { mapScoreToGradeBand } from './rubric';

export class AuthorRollingScoreService {
  /**
   * Calculates rolling author quality score and UN SDG leadership across all published works.
   */
  public calculateRollingScore(
    authorId: string,
    authorName: string,
    cards: QrateCardData[]
  ): AuthorRollingScore {
    if (cards.length === 0) {
      return {
        authorId,
        authorName,
        totalPublications: 0,
        averageQrateScore: 0,
        rollingGradeBand: 'B',
        topSdgs: [],
        lastUpdated: new Date().toISOString(),
      };
    }

    const confirmedCards = cards.filter((c) => c.status === 'confirmed' || c.status === 'finalized');
    const targetCards = confirmedCards.length > 0 ? confirmedCards : cards;

    const totalScore = targetCards.reduce((sum, c) => sum + c.overallScore, 0);
    const averageScore = Math.round((totalScore / targetCards.length) * 10) / 10;
    const rollingGradeBand = mapScoreToGradeBand(averageScore);

    // Count SDGs
    const sdgFrequency: Record<number, number> = {};
    for (const card of targetCards) {
      for (const sdg of card.unSdgAlignments) {
        sdgFrequency[sdg.goalNumber] = (sdgFrequency[sdg.goalNumber] || 0) + 1;
      }
    }

    const sortedSdgs = Object.entries(sdgFrequency)
      .sort((a, b) => b[1] - a[1])
      .map(([num]) => parseInt(num, 10))
      .slice(0, 5);

    return {
      authorId,
      authorName,
      totalPublications: targetCards.length,
      averageQrateScore: averageScore,
      rollingGradeBand,
      topSdgs: sortedSdgs,
      lastUpdated: new Date().toISOString(),
    };
  }
}

export const defaultAuthorRollingScoreService = new AuthorRollingScoreService();
