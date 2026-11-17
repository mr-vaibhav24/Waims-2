import type { GstTaxBreakdown } from '@waims/types';

export const SELLER_GST_CONFIG = {
  legalName: 'WAIMS ACADEMIC PUBLISHING PRIVATE LIMITED',
  tradeName: 'WAIMS Publishing',
  gstin: '07AABCW1234F1Z5',
  pan: 'AABCW1234F',
  address: 'Plot 42, Institutional Area, Sector 62, New Delhi 110001, India',
  stateCode: '07',
  stateName: 'Delhi',
  email: 'billing@waims.org',
  sacCode: '998431', // Online text books, periodicals, and online content publishing
};

export const INDIAN_STATES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '97': 'Other Territory',
  '99': 'Center Jurisdiction',
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/**
 * Validates a 15-character Indian Goods and Services Tax Identification Number (GSTIN).
 */
export function isValidGstin(gstin: string): boolean {
  if (!gstin || typeof gstin !== 'string') return false;
  const clean = gstin.trim().toUpperCase();
  if (!GSTIN_REGEX.test(clean)) return false;
  const stateCode = clean.substring(0, 2);
  return Boolean(INDIAN_STATES[stateCode]);
}

/**
 * Extracts state code from GSTIN or falls back to provided state code.
 */
export function resolveBuyerStateCode(buyerGstin?: string, fallbackStateCode?: string): string | undefined {
  if (buyerGstin && isValidGstin(buyerGstin)) {
    return buyerGstin.trim().toUpperCase().substring(0, 2);
  }
  return fallbackStateCode ? fallbackStateCode.padStart(2, '0') : undefined;
}

export interface CalculateTaxParams {
  taxableAmount: number;
  buyerCountry?: string; // Default 'IN'
  buyerStateCode?: string; // e.g. '07' or '27'
  buyerGstin?: string;
  sacCode?: string;
}

/**
 * Calculates correct GST tax breakdown for domestic (intra/inter state) and international export transactions.
 */
export function calculateGstBreakdown({
  taxableAmount,
  buyerCountry = 'IN',
  buyerStateCode,
  buyerGstin,
  sacCode = SELLER_GST_CONFIG.sacCode,
}: CalculateTaxParams): GstTaxBreakdown {
  const roundedTaxable = Math.round(taxableAmount * 100) / 100;
  const country = (buyerCountry || 'IN').toUpperCase();

  // 1. Export of services (outside India): Zero-rated under LUT
  if (country !== 'IN') {
    return {
      taxableAmount: roundedTaxable,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: 0,
      igstAmount: 0,
      totalTaxAmount: 0,
      totalInvoiceAmount: roundedTaxable,
      taxType: 'export_zero_rated',
      placeOfSupply: `Export to ${country}`,
      hsnSacCode: sacCode,
    };
  }

  // 2. Domestic India Supply: Resolve State
  const resolvedStateCode = resolveBuyerStateCode(buyerGstin, buyerStateCode) || '07';
  const stateName = INDIAN_STATES[resolvedStateCode] || 'Unknown';
  const placeOfSupply = `${resolvedStateCode} - ${stateName}`;

  // Seller is in Delhi ('07')
  const isIntraState = resolvedStateCode === SELLER_GST_CONFIG.stateCode;

  if (isIntraState) {
    // 9% CGST + 9% SGST
    const cgstRate = 0.09;
    const sgstRate = 0.09;
    const cgstAmount = Math.round(roundedTaxable * cgstRate * 100) / 100;
    const sgstAmount = Math.round(roundedTaxable * sgstRate * 100) / 100;
    const totalTaxAmount = Math.round((cgstAmount + sgstAmount) * 100) / 100;
    const totalInvoiceAmount = Math.round((roundedTaxable + totalTaxAmount) * 100) / 100;

    return {
      taxableAmount: roundedTaxable,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate: 0,
      igstAmount: 0,
      totalTaxAmount,
      totalInvoiceAmount,
      taxType: 'intra_state',
      placeOfSupply,
      hsnSacCode: sacCode,
    };
  } else {
    // 18% IGST
    const igstRate = 0.18;
    const igstAmount = Math.round(roundedTaxable * igstRate * 100) / 100;
    const totalTaxAmount = igstAmount;
    const totalInvoiceAmount = Math.round((roundedTaxable + totalTaxAmount) * 100) / 100;

    return {
      taxableAmount: roundedTaxable,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate,
      igstAmount,
      totalTaxAmount,
      totalInvoiceAmount,
      taxType: 'inter_state',
      placeOfSupply,
      hsnSacCode: sacCode,
    };
  }
}
