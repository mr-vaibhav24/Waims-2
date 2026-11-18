import {
  type QrateCardData,
  type QrateAppealRequest,
  type DimensionScore,
} from '@waims/types';
import { mapScoreToGradeBand, renormalizeWeights } from './rubric';

export class QrateStore {
  private assessments = new Map<string, QrateCardData>();
  private appeals = new Map<string, QrateAppealRequest>();

  public saveAssessment(card: QrateCardData): QrateCardData {
    this.assessments.set(card.assessmentId, card);
    // Also index by bookId
    this.assessments.set(`book:${card.bookId}`, card);
    return card;
  }

  public getAssessment(idOrBookId: string): QrateCardData | undefined {
    return this.assessments.get(idOrBookId) || this.assessments.get(`book:${idOrBookId}`);
  }

  /**
   * Human assessor reviews, overrides dimension scores with notes, and confirms the Qrate assessment.
   */
  public confirmAssessment(
    assessmentId: string,
    assessorId: string,
    assessorName: string,
    dimensionOverrides: {
      dimension: string;
      overrideScore?: number;
      isNa?: boolean;
      notes?: string;
    }[]
  ): QrateCardData {
    const existing = this.assessments.get(assessmentId);
    if (!existing) {
      throw new Error(`Assessment ${assessmentId} not found`);
    }

    // Apply overrides
    const updatedDimensions: DimensionScore[] = existing.dimensions.map((dim) => {
      const override = dimensionOverrides.find((o) => o.dimension === dim.dimension);
      if (!override) return dim;

      const newIsNa = override.isNa !== undefined ? override.isNa : dim.isNa;
      const newScore = override.overrideScore !== undefined ? override.overrideScore : dim.score;

      // Rule: If score changed by more than 5 points, require notes!
      if (Math.abs(newScore - dim.score) > 5 && (!override.notes || override.notes.trim().length < 10)) {
        throw new Error(
          `Assessor notes of at least 10 characters required when overriding score for ${dim.dimension} by > 5 points.`
        );
      }

      return {
        ...dim,
        score: newScore,
        isNa: newIsNa,
        assessorOverrideScore: override.overrideScore,
        assessorNotes: override.notes || dim.assessorNotes,
      };
    });

    // Re-normalize weights
    const reweighted = renormalizeWeights(
      updatedDimensions.map((d) => ({ key: d.dimension, isNa: d.isNa }))
    );

    for (const d of updatedDimensions) {
      d.effectiveWeight = reweighted[d.dimension] || 0;
    }

    // Re-compute overall quality score
    let weightedQualitySum = 0;
    for (const d of updatedDimensions) {
      if (d.dimension !== 'contributor_credibility' && !d.isNa) {
        weightedQualitySum += d.score * (d.effectiveWeight / 100);
      }
    }
    const overallScore = Math.round(weightedQualitySum * 10) / 10;
    const gradeBand = mapScoreToGradeBand(overallScore);

    const updatedCard: QrateCardData = {
      ...existing,
      overallScore,
      gradeBand,
      qualityScore: overallScore,
      dimensions: updatedDimensions,
      status: 'confirmed',
      assessorId,
      assessorName,
      confirmedAt: new Date().toISOString(),
      isPaymentDecoupled: true, // immutable
    };

    this.saveAssessment(updatedCard);
    return updatedCard;
  }

  /**
   * Submits a formal author appeal.
   */
  public submitAppeal(request: QrateAppealRequest): { success: boolean; appealId: string; status: string } {
    const existing = this.assessments.get(request.assessmentId);
    if (!existing) {
      throw new Error(`Assessment ${request.assessmentId} not found`);
    }

    // Ensure payment cannot buy Qrate
    if (!existing.isPaymentDecoupled) {
      throw new Error('Integrity violation: Qrate decoupled status corrupted.');
    }

    const appealId = `appeal-${Date.now()}`;
    this.appeals.set(appealId, request);

    existing.status = 'appealed';
    this.saveAssessment(existing);

    return {
      success: true,
      appealId,
      status: 'appealed',
    };
  }

  /** All assessments (unique, newest first by confirmation, drafts first). */
  public listAssessments(): QrateCardData[] {
    const seen = new Map<string, QrateCardData>();
    for (const [k, v] of this.assessments) if (!k.startsWith('book:')) seen.set(v.assessmentId, v);
    return [...seen.values()].sort((x, y) => (x.confirmedAt ?? '').localeCompare(y.confirmedAt ?? ''));
  }

  public getAppeals(): QrateAppealRequest[] {
    return Array.from(this.appeals.values());
  }

  public clear(): void {
    this.assessments.clear();
    this.appeals.clear();
  }
}

// One instance per server process (Next.js dev bundles routes separately; in-memory until Postgres).
const g = globalThis as unknown as { __defaultQrateStore?: QrateStore };
export const defaultQrateStore: QrateStore = (g.__defaultQrateStore ??= new QrateStore());
