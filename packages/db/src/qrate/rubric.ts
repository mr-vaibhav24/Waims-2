import {
  type DimensionConfig,
  type QrateDimensionKey,
  type QrateGradeBand,
} from '@waims/types';

export const STANDARD_QRATE_DIMENSIONS: Record<QrateDimensionKey, DimensionConfig> = {
  research_depth: {
    key: 'research_depth',
    name: 'Research Depth & Methodology',
    description: 'Empirical rigor, depth of literature review, evidentiary validation, and reproducibility of analysis.',
    defaultWeight: 25,
    isLens: false,
  },
  innovation: {
    key: 'innovation',
    name: 'Originality & Conceptual Novelty',
    description: 'Fresh theoretical paradigms, inventive frameworks, and discovery beyond established academic consensus.',
    defaultWeight: 20,
    isLens: false,
  },
  social_benefit: {
    key: 'social_benefit',
    name: 'Societal & Humanitarian Impact',
    description: 'Direct applicability to public welfare, policy reform, equity, and human development.',
    defaultWeight: 15,
    isLens: false,
  },
  un_sdg_alignment: {
    key: 'un_sdg_alignment',
    name: 'UN Sustainable Development Goals (SDG)',
    description: 'Explicit alignment with United Nations 2030 Agenda targets and sustainable development metrics.',
    defaultWeight: 10,
    isLens: true,
    sdgGoals: [3, 4, 9, 11, 16],
  },
  green_environment: {
    key: 'green_environment',
    name: 'Ecological & Green Transition',
    description: 'Ecological sustainability, biodiversity awareness, circularity, and environmental footprint reduction.',
    defaultWeight: 10,
    isLens: true,
    sdgGoals: [12, 13, 14, 15],
  },
  energy_lens: {
    key: 'energy_lens',
    name: 'Clean Energy & Resource Efficiency',
    description: 'Decarbonization, renewable energy transition, thermal efficiency, and energy grid resilience.',
    defaultWeight: 10,
    isLens: true,
    sdgGoals: [7, 9],
  },
  governance_academic: {
    key: 'governance_academic',
    name: 'Academic Ethics & Governance',
    description: 'Transparency, institutional integrity, citation probity, and conflict of interest disclosures.',
    defaultWeight: 10,
    isLens: false,
  },
  contributor_credibility: {
    key: 'contributor_credibility',
    name: 'Contributor Research Credibility',
    description: 'Scholarly trajectory, peer citations, and institutional affiliations (kept strictly separate from quality score).',
    defaultWeight: 0, // separate metric!
    isLens: false,
  },
};

export const UN_SDG_DEFINITIONS: Record<number, { name: string; description: string }> = {
  1: { name: 'No Poverty', description: 'End poverty in all its forms everywhere.' },
  2: { name: 'Zero Hunger', description: 'End hunger, achieve food security and improved nutrition.' },
  3: { name: 'Good Health & Well-being', description: 'Ensure healthy lives and promote well-being for all at all ages.' },
  4: { name: 'Quality Education', description: 'Ensure inclusive and equitable quality education and promote lifelong learning opportunities.' },
  5: { name: 'Gender Equality', description: 'Achieve gender equality and empower all women and girls.' },
  6: { name: 'Clean Water & Sanitation', description: 'Ensure availability and sustainable management of water and sanitation for all.' },
  7: { name: 'Affordable & Clean Energy', description: 'Ensure access to affordable, reliable, sustainable and modern energy for all.' },
  8: { name: 'Decent Work & Economic Growth', description: 'Promote sustained, inclusive and sustainable economic growth.' },
  9: { name: 'Industry, Innovation & Infrastructure', description: 'Build resilient infrastructure, promote inclusive and sustainable industrialization.' },
  10: { name: 'Reduced Inequalities', description: 'Reduce inequality within and among countries.' },
  11: { name: 'Sustainable Cities & Communities', description: 'Make cities and human settlements inclusive, safe, resilient and sustainable.' },
  12: { name: 'Responsible Consumption & Production', description: 'Ensure sustainable consumption and production patterns.' },
  13: { name: 'Climate Action', description: 'Take urgent action to combat climate change and its impacts.' },
  14: { name: 'Life Below Water', description: 'Conserve and sustainably use the oceans, seas and marine resources.' },
  15: { name: 'Life on Land', description: 'Protect, restore and promote sustainable use of terrestrial ecosystems.' },
  16: { name: 'Peace, Justice & Strong Institutions', description: 'Promote peaceful and inclusive societies for sustainable development.' },
  17: { name: 'Partnerships for the Goals', description: 'Strengthen the means of implementation and revitalize the global partnership.' },
};

/**
 * Maps a numeric composite score (0-100) to the 7 WAIMS Grade Bands.
 */
export function mapScoreToGradeBand(score: number): QrateGradeBand {
  if (score >= 95.0) return 'A+++';
  if (score >= 90.0) return 'A++';
  if (score >= 85.0) return 'A+';
  if (score >= 80.0) return 'A';
  if (score >= 75.0) return 'B+++';
  if (score >= 70.0) return 'B++';
  if (score >= 60.0) return 'B';
  return 'REVISE';
}

/**
 * Re-normalizes weights across active dimensions when lenses are marked N/A.
 */
export function renormalizeWeights(
  activeDimensions: { key: QrateDimensionKey; isNa: boolean }[]
): Record<QrateDimensionKey, number> {
  const activeKeys = activeDimensions
    .filter((d) => !d.isNa && d.key !== 'contributor_credibility')
    .map((d) => d.key);

  const rawSum = activeKeys.reduce((sum, key) => sum + (STANDARD_QRATE_DIMENSIONS[key]?.defaultWeight || 0), 0);

  const weights: Record<string, number> = {};

  if (rawSum === 0) {
    // If all are marked N/A (edge case), distribute evenly across non-lenses
    const nonLenses = Object.values(STANDARD_QRATE_DIMENSIONS).filter((d) => !d.isLens && d.key !== 'contributor_credibility');
    const evenWeight = 100 / nonLenses.length;
    for (const d of nonLenses) {
      weights[d.key] = Math.round(evenWeight * 100) / 100;
    }
  } else {
    for (const key of activeKeys) {
      const defaultW = STANDARD_QRATE_DIMENSIONS[key]?.defaultWeight || 0;
      const normalized = Math.round((defaultW / rawSum) * 10000) / 100; // 2 decimal precision
      weights[key] = normalized;
    }
  }

  // Contributor credibility is always weight 0 in quality score
  weights['contributor_credibility'] = 0;

  return weights as Record<QrateDimensionKey, number>;
}
