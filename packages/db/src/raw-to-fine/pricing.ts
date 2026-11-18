import type {
  RawToFineCurrency,
  RawToFineLevel,
  RawToFinePriceTier,
  RawToFineQuote
} from '@waims/types';
import { calculateGstBreakdown } from '../commerce/tax';

/**
 * Published fixed price list for WAIMS Raw to Fine service.
 * Quotes are always computed deterministically from this table.
 */
export const RAW_TO_FINE_PRICE_LIST: Readonly<Record<RawToFineLevel, RawToFinePriceTier>> = {
  beginner: {
    level: 'beginner',
    label: 'Beginner (Structural Re-engineering)',
    description:
      'Comprehensive restructuring, academic copyediting, citation formatting, and full layout design for raw notes or early drafts.',
    baseFeeInr: 7500,
    perPageInr: 220,
    baseFeeUsd: 95,
    perPageUsd: 3,
    estimatedTurnaroundDays: 14,
    includedRevisions: 2
  },
  mid: {
    level: 'mid',
    label: 'Mid (Substantive Editorial Polish)',
    description:
      'Substantive editing, flow refinement, reference verification, and publication-grade formatting for structured manuscripts.',
    baseFeeInr: 4500,
    perPageInr: 140,
    baseFeeUsd: 55,
    perPageUsd: 2,
    estimatedTurnaroundDays: 10,
    includedRevisions: 2
  },
  ready: {
    level: 'ready',
    label: 'Ready (Final Proofing & Typesetting)',
    description:
      'Final proofreading, typography polish, and multi-format production (PDF, DOCX, HTML) for near-ready manuscripts.',
    baseFeeInr: 2500,
    perPageInr: 75,
    baseFeeUsd: 35,
    perPageUsd: 1,
    estimatedTurnaroundDays: 5,
    includedRevisions: 1
  }
};

export function getPublishedRawToFinePriceList(): RawToFinePriceTier[] {
  return [
    RAW_TO_FINE_PRICE_LIST.beginner,
    RAW_TO_FINE_PRICE_LIST.mid,
    RAW_TO_FINE_PRICE_LIST.ready
  ];
}

export function computeRawToFineQuote(params: {
  level: RawToFineLevel;
  pages: number;
  currency: RawToFineCurrency;
  buyerCountry: string;
  buyerStateCode?: string;
  buyerGstin?: string;
  now?: Date;
}): RawToFineQuote {
  const tier = RAW_TO_FINE_PRICE_LIST[params.level];
  const baseFee = params.currency === 'INR' ? tier.baseFeeInr : tier.baseFeeUsd;
  const perPageFee = params.currency === 'INR' ? tier.perPageInr : tier.perPageUsd;
  const pagesSubtotal = Math.round(perPageFee * params.pages * 100) / 100;
  const subtotal = Math.round((baseFee + pagesSubtotal) * 100) / 100;

  const gst = calculateGstBreakdown({
    taxableAmount: subtotal,
    buyerCountry: params.buyerCountry,
    buyerStateCode: params.buyerStateCode,
    buyerGstin: params.buyerGstin,
    sacCode: '998431'
  });

  const now = params.now ?? new Date();
  const validUntil = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  return {
    level: params.level,
    pages: params.pages,
    currency: params.currency,
    baseFee,
    perPageFee,
    pagesSubtotal,
    subtotal,
    gst,
    totalAmount: gst.totalInvoiceAmount,
    quotedAt: now.toISOString(),
    validUntil: validUntil.toISOString()
  };
}
