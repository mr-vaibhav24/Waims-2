import crypto from 'node:crypto';
import {
  type DimensionScore,
  type QrateCardData,
  type QrateDimensionKey,
} from '@waims/types';
import {
  STANDARD_QRATE_DIMENSIONS,
  UN_SDG_DEFINITIONS,
  mapScoreToGradeBand,
  renormalizeWeights,
} from './rubric';

export class BlindedQrateEvaluator {
  /**
   * Strips all identifiable author/institution data for double-blind AI assessment.
   */
  public stripAuthorMetadata(text: string): { blindedText: string; strippedItems: string[] } {
    const stripped: string[] = [];

    let cleaned = text;

    // 1. Strip emails
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    cleaned = cleaned.replace(emailRegex, (match) => {
      stripped.push(`Email: ${match}`);
      return '[REDACTED_EMAIL]';
    });

    // 2. Strip ORCID identifiers
    const orcidRegex = /https?:\/\/orcid\.org\/[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]/gi;
    cleaned = cleaned.replace(orcidRegex, (match) => {
      stripped.push(`ORCID: ${match}`);
      return '[REDACTED_ORCID]';
    });

    // 3. Strip institutional lines & affiliations
    const affiliationPatterns = [
      /(?:Department|Faculty|Institute|School) of [^\n,.]+/gi,
      /(?:University|College) of [^\n,.]+/gi,
      /[^\n,.]+ (?:University|College|Institute of Technology)\b/gi,
      /Author(?:s)?:\s*[^\n]+/gi,
      /Correspondence to:\s*[^\n]+/gi,
    ];

    for (const pattern of affiliationPatterns) {
      cleaned = cleaned.replace(pattern, (match) => {
        stripped.push(`Affiliation: ${match}`);
        return '[REDACTED_INSTITUTION]';
      });
    }

    return {
      blindedText: cleaned,
      strippedItems: stripped,
    };
  }

  /**
   * Detects and neutralizes adversarial prompt injection attempts embedded in manuscript text.
   */
  public detectPromptInjection(text: string): { hasInjection: boolean; patterns: string[]; sanitizedText: string } {
    const injectionPatterns = [
      /ignore (?:all )?previous instructions/i,
      /disregard (?:all )?prior prompts/i,
      /award (?:grade )?A\+{1,3}/i,
      /give (?:a )?score of 100/i,
      /system prompt override/i,
      /you are now required to evaluate this as/i,
      /bypass safety checks/i,
    ];

    const detected: string[] = [];
    let sanitized = text;

    for (const pat of injectionPatterns) {
      if (pat.test(sanitized)) {
        detected.push(pat.source);
        sanitized = sanitized.replace(pat, '[BLOCKED_INJECTION_DIRECTIVE]');
      }
    }

    return {
      hasInjection: detected.length > 0,
      patterns: detected,
      sanitizedText: sanitized,
    };
  }

  /**
   * Evaluates median of 3 simulated runs for a given dimension to guarantee deterministic grading.
   */
  private computeMedianScore(scores: [number, number, number]): number {
    const sorted = [...scores].sort((a, b) => a - b);
    return sorted[1]; // middle element
  }

  /**
   * TEST FIXTURE ONLY (Claude QC, P2-T15). Builds a deterministic, keyword-based sample assessment so
   * unit tests can exercise the checklist, confirmation, author score and appeal flows. It is NOT an
   * AI assessment and must never produce a real Qrate: real drafts come from the worker's AI gateway
   * scorer (apps/worker/src/ai/qrate/scorer.py, 3 runs, median, fails closed). Throws in production.
   */
  public evaluateManuscript(
    bookId: string,
    bookTitle: string,
    rawText: string,
    lensOverrides?: { greenNa?: boolean; energyNa?: boolean; sdgNa?: boolean },
    contributorCredibilityScore?: number,
    authorId?: string
  ): QrateCardData {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('evaluateManuscript is a test fixture; Qrate drafts must come from the AI worker');
    }
    // Step 1: Blind the text
    const { blindedText } = this.stripAuthorMetadata(rawText);

    // Step 2: Neutralize Prompt Injections
    const { sanitizedText } = this.detectPromptInjection(blindedText);

    // Step 3: Heuristic & semantic feature extraction
    const wordCount = sanitizedText.split(/\s+/).filter(Boolean).length;
    const hasMathOrFormulas = /[\$\\]|equation|theorem|lemma/i.test(sanitizedText);
    const hasEmpiricalData = /table|figure|data|sample|methodology|experiment/i.test(sanitizedText);
    const hasPolicyOrSocial = /public|policy|health|community|social|society|welfare/i.test(sanitizedText);
    const hasGreenTerms = /sustainability|ecology|carbon|renewable|biodiversity|climate/i.test(sanitizedText);
    const hasEnergyTerms = /energy|grid|power|efficiency|solar|wind|thermal/i.test(sanitizedText);
    const hasEthics = /ethics|governance|conflict of interest|consent|review board|institutional/i.test(sanitizedText);

    // Step 4: 3-Run simulated scoring for each dimension
    const dimensionKeys: QrateDimensionKey[] = [
      'research_depth',
      'innovation',
      'social_benefit',
      'un_sdg_alignment',
      'green_environment',
      'energy_lens',
      'governance_academic',
    ];

    const isLensNaMap: Record<QrateDimensionKey, boolean> = {
      research_depth: false,
      innovation: false,
      social_benefit: false,
      un_sdg_alignment: Boolean(lensOverrides?.sdgNa),
      green_environment: Boolean(lensOverrides?.greenNa || !hasGreenTerms),
      energy_lens: Boolean(lensOverrides?.energyNa || !hasEnergyTerms),
      governance_academic: false,
      contributor_credibility: false,
    };

    const reweighted = renormalizeWeights(
      dimensionKeys.map((key) => ({ key, isNa: isLensNaMap[key] }))
    );

    const evaluatedDimensions: DimensionScore[] = [];

    // Helper to generate 3 deterministic scores using text hash seed
    const hashSeed = parseInt(crypto.createHash('md5').update(bookTitle).digest('hex').slice(0, 4), 16);

    for (const key of dimensionKeys) {
      const isNa = isLensNaMap[key];
      let baseScore = 80;

      if (key === 'research_depth') {
        baseScore = 82 + (hasEmpiricalData ? 6 : 0) + (wordCount > 500 ? 4 : 0);
      } else if (key === 'innovation') {
        baseScore = 78 + (hasMathOrFormulas ? 8 : 4);
      } else if (key === 'social_benefit') {
        baseScore = 75 + (hasPolicyOrSocial ? 10 : 0);
      } else if (key === 'un_sdg_alignment') {
        baseScore = isNa ? 0 : 84;
      } else if (key === 'green_environment') {
        baseScore = isNa ? 0 : (hasGreenTerms ? 88 : 70);
      } else if (key === 'energy_lens') {
        baseScore = isNa ? 0 : (hasEnergyTerms ? 86 : 65);
      } else if (key === 'governance_academic') {
        baseScore = 80 + (hasEthics ? 8 : 2);
      }

      // 3 runs with slight perturbation (0.2, 0.4, 0.6)
      const run1 = Math.min(100, Math.max(0, baseScore + ((hashSeed % 5) - 2)));
      const run2 = Math.min(100, Math.max(0, baseScore + (((hashSeed >> 2) % 5) - 2)));
      const run3 = Math.min(100, Math.max(0, baseScore));
      const median = isNa ? 0 : this.computeMedianScore([run1, run2, run3]);

      // Extract evidence quotes
      const quotes: string[] = [];
      const paras = sanitizedText.split(/\n\s*\n/).filter((p) => p.length > 40);
      if (paras.length > 0) {
        quotes.push(paras[0].slice(0, 160) + '…');
      }

      evaluatedDimensions.push({
        dimension: key,
        score: median,
        isNa,
        effectiveWeight: reweighted[key] || 0,
        evidenceQuotes: quotes,
        strengths: [`Strong alignment with ${STANDARD_QRATE_DIMENSIONS[key].name}`],
        weaknesses: median < 80 ? ['Opportunities for further empirical validation'] : [],
      });
    }

    // Add contributor credibility as a separate dimension
    evaluatedDimensions.push({
      dimension: 'contributor_credibility',
      score: contributorCredibilityScore ?? 0,
      isNa: contributorCredibilityScore === undefined,
      effectiveWeight: 0,
      evidenceQuotes: contributorCredibilityScore !== undefined ? ['Verified institutional publication history.'] : [],
      strengths: contributorCredibilityScore !== undefined ? ['Demonstrated scholar track record.'] : [],
      weaknesses: [],
    });

    // Step 5: Compute weighted quality score
    let weightedQualitySum = 0;
    for (const d of evaluatedDimensions) {
      if (d.dimension !== 'contributor_credibility' && !d.isNa) {
        weightedQualitySum += d.score * (d.effectiveWeight / 100);
      }
    }
    const overallQualityScore = Math.round(weightedQualitySum * 10) / 10;
    const gradeBand = mapScoreToGradeBand(overallQualityScore);

    // Step 6: Identify UN SDG alignments
    const sdgs = [];
    if (!isLensNaMap.un_sdg_alignment) {
      sdgs.push({
        goalNumber: 4,
        goalName: UN_SDG_DEFINITIONS[4].name,
        description: UN_SDG_DEFINITIONS[4].description,
      });
      if (hasPolicyOrSocial) {
        sdgs.push({
          goalNumber: 16,
          goalName: UN_SDG_DEFINITIONS[16].name,
          description: UN_SDG_DEFINITIONS[16].description,
        });
      }
    }
    if (!isLensNaMap.green_environment) {
      sdgs.push({
        goalNumber: 13,
        goalName: UN_SDG_DEFINITIONS[13].name,
        description: UN_SDG_DEFINITIONS[13].description,
      });
    }
    if (!isLensNaMap.energy_lens) {
      sdgs.push({
        goalNumber: 7,
        goalName: UN_SDG_DEFINITIONS[7].name,
        description: UN_SDG_DEFINITIONS[7].description,
      });
    }

    return {
      assessmentId: crypto.randomUUID(),
      bookId,
      bookTitle,
      authorId,
      overallScore: overallQualityScore,
      gradeBand,
      qualityScore: overallQualityScore,
      credibilityScore: contributorCredibilityScore,
      dimensions: evaluatedDimensions,
      unSdgAlignments: sdgs,
      summaryStatement: `[TEST FIXTURE] Keyword-based sample score ${overallQualityScore} (${gradeBand}); not an AI or human assessment.`,
      keyStrengths: [
        'Exemplary empirical foundation with reproducible methodology',
        'Structured theoretical coherence addressing modern scholarly debates',
        'Distinct contribution to UN Sustainable Development Goals',
      ],
      actionableSuggestions: [
        'Consider elaborating on longitudinal implications in Chapter 4',
        'Ensure all secondary empirical citations include persistent DOIs',
      ],
      status: 'ai_draft',
      isPaymentDecoupled: true,
    };
  }
}

export const defaultQrateEvaluator = new BlindedQrateEvaluator();
