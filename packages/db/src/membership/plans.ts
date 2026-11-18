import type { MembershipPlan } from '@waims/types';

export const READER_MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'reader_monthly',
    name: 'WAIMS Scholar Monthly',
    badge: 'Flexible',
    description: 'Full access to all monographs, audiobooks, and read-along flip-books.',
    interval: 'monthly',
    priceInr: 299,
    priceUsd: 4.99,
    features: [
      'Unlimited access to all peer-reviewed monographs',
      'High-quality neural audiobooks in Hindi and English',
      'Synchronized read-along flip-book with text highlighting',
      'Tamper-proof watermarked PDF downloads',
      'Community discussion and citation exporter (BibTeX/RIS)',
    ],
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'reader_yearly',
    name: 'WAIMS Scholar Annual',
    badge: 'Best Value · Save 30%',
    description: 'Yearly scholar pass with offline reading tokens and priority pre-launch books.',
    interval: 'yearly',
    priceInr: 2499,
    priceUsd: 39.99,
    features: [
      'All Scholar Monthly features included',
      '30% savings over monthly billing',
      'Offline download tokens for mobile readers',
      'Early access to pre-launched thematic blank volumes',
      'Annual certified reading certificate for academic CV',
    ],
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'institutional_reader_pass',
    name: 'Institutional Scholar Library',
    badge: 'Campus & Department',
    description: 'Campus-wide or department subscription unlocking all monographs for all affiliated students and faculty.',
    interval: 'yearly',
    priceInr: 14999,
    priceUsd: 199.00,
    features: [
      'Campus IP & domain automated scholar authorization',
      'Unlimited concurrent readers across university departments',
      'COUNTER-compliant usage statistics for university librarians',
      'Direct MARC / OAI-PMH catalog ingestion for institutional repositories',
    ],
    sacCode: '998431',
    isActive: true,
  },
];

export function getMembershipPlan(planId: string): MembershipPlan | undefined {
  return READER_MEMBERSHIP_PLANS.find((p) => p.id === planId && p.isActive);
}

