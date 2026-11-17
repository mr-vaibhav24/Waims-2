import { z } from 'zod';

/**
 * Currency code supported across WAIMS commerce.
 */
export const CurrencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
export type Currency = z.infer<typeof CurrencySchema>;

/**
 * Billing frequency: one-time project fee or recurring yearly/monthly.
 */
export const BillingIntervalSchema = z.enum(['one_time', 'monthly', 'yearly']);
export type BillingInterval = z.infer<typeof BillingIntervalSchema>;

/**
 * Pricing Plan Definition.
 */
export const PricingPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  badge: z.string().optional(),
  description: z.string(),
  interval: BillingIntervalSchema,
  priceInr: z.number().nonnegative(),
  priceUsd: z.number().nonnegative(),
  features: z.array(z.string()),
  quotas: z.object({
    bookProjects: z.number(), // -1 = unlimited
    aiChecks: z.number(),     // plagiarism / formatting / grammar checks
    storageMb: z.number(),
    teamMembers: z.number(),
  }),
  sacCode: z.string().default('998431'), // Online publishing & text content services
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type PricingPlan = z.infer<typeof PricingPlanSchema>;

/**
 * Catalog Add-on Definition.
 */
export const AddonItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['audio', 'editorial', 'marketing', 'legal', 'print']),
  description: z.string(),
  priceInr: z.number().nonnegative(),
  priceUsd: z.number().nonnegative(),
  sacCode: z.string().default('998431'),
  isActive: z.boolean().default(true),
});
export type AddonItem = z.infer<typeof AddonItemSchema>;

/**
 * Indian State GST Codes (01 to 37).
 */
export const IndianStateCodeSchema = z.enum([
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
  '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
  '31', '32', '33', '34', '35', '36', '37', '97', '99',
]);
export type IndianStateCode = z.infer<typeof IndianStateCodeSchema>;

/**
 * GST Tax Split Structure.
 */
export const GstTaxBreakdownSchema = z.object({
  taxableAmount: z.number(),
  cgstRate: z.number(), // e.g. 0.09 (9%)
  cgstAmount: z.number(),
  sgstRate: z.number(), // e.g. 0.09 (9%)
  sgstAmount: z.number(),
  igstRate: z.number(), // e.g. 0.18 (18%)
  igstAmount: z.number(),
  totalTaxAmount: z.number(),
  totalInvoiceAmount: z.number(),
  taxType: z.enum(['intra_state', 'inter_state', 'export_zero_rated', 'exempt']),
  placeOfSupply: z.string(),
  hsnSacCode: z.string(),
});
export type GstTaxBreakdown = z.infer<typeof GstTaxBreakdownSchema>;

/**
 * GST Tax Invoice.
 */
export const GstTaxInvoiceSchema = z.object({
  invoiceNumber: z.string(), // e.g. "WAIMS/2026-27/0001"
  invoiceDate: z.string(),
  financialYear: z.string(), // e.g. "2026-27"
  seller: z.object({
    legalName: z.string(),
    tradeName: z.string(),
    gstin: z.string(),
    pan: z.string(),
    address: z.string(),
    stateCode: z.string(),
    stateName: z.string(),
    email: z.string(),
  }),
  buyer: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string().optional(),
    gstin: z.string().optional(),
    address: z.string(),
    stateCode: z.string().optional(),
    stateName: z.string().optional(),
    countryCode: z.string().default('IN'),
  }),
  items: z.array(
    z.object({
      description: z.string(),
      sacCode: z.string(),
      quantity: z.number().int().positive().default(1),
      unitPrice: z.number().nonnegative(),
      discountAmount: z.number().nonnegative().default(0),
      taxableAmount: z.number().nonnegative(),
    })
  ),
  tax: GstTaxBreakdownSchema,
  currency: CurrencySchema,
  paymentDetails: z.object({
    orderId: z.string(),
    paymentId: z.string(),
    paymentProvider: z.string(),
    paidAt: z.string(),
  }),
  digitalSealHash: z.string(), // SHA-256 integrity seal
});
export type GstTaxInvoice = z.infer<typeof GstTaxInvoiceSchema>;

/**
 * Coupon Definition.
 */
export const CouponSchema = z.object({
  code: z.string().min(3).max(20).toUpperCase(),
  description: z.string(),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive(), // e.g. 20 for 20% or 500 for ₹500
  minPurchaseInr: z.number().nonnegative().default(0),
  maxDiscountInr: z.number().optional(), // cap for percentage discounts
  validFrom: z.string(),
  validUntil: z.string(),
  usageLimit: z.number().int().positive().optional(),
  timesUsed: z.number().int().nonnegative().default(0),
  allowedPlanIds: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});
export type Coupon = z.infer<typeof CouponSchema>;

/**
 * Subscription Status and Details.
 */
export const SubscriptionStatusSchema = z.enum([
  'trialing',
  'active',
  'past_due',
  'cancelled',
  'expired',
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export const SubscriptionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  institutionId: z.string().optional(),
  planId: z.string(),
  status: SubscriptionStatusSchema,
  currentPeriodStart: z.string(),
  currentPeriodEnd: z.string(),
  autoRenew: z.boolean().default(true),
  quotas: z.object({
    bookProjectsLimit: z.number(),
    bookProjectsUsed: z.number(),
    aiChecksLimit: z.number(),
    aiChecksUsed: z.number(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Subscription = z.infer<typeof SubscriptionSchema>;

export const DEFAULT_PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free_reader',
    name: 'Free Reader',
    badge: 'Open Access',
    description: 'Explore open-access monographs, sample preview chapters, and join the academic community.',
    interval: 'one_time',
    priceInr: 0,
    priceUsd: 0,
    features: [
      'Read all open-access monographs in the flip-book',
      'Preview first chapter of any paid monograph',
      'Community discussion forums and citation tools',
      'Personal reading library & bookmarking',
      'Standard search across English and Hindi titles',
    ],
    quotas: {
      bookProjects: 0,
      aiChecks: 0,
      storageMb: 100,
      teamMembers: 1,
    },
    sacCode: '998431',
    isPopular: false,
    isActive: true,
  },
  {
    id: 'student_author',
    name: 'Student Scholar',
    badge: 'Undergraduate & Masters',
    description: 'Designed for students publishing theses, dissertations, and research papers as recognized academic volumes.',
    interval: 'one_time',
    priceInr: 999,
    priceUsd: 19,
    features: [
      '1 Published book project with registered ISBN',
      'Double-blind peer review submission',
      'Basic formatting inspection & plagiarism score',
      'Author profile with ORCID integration',
      'Digital certificate of publication',
    ],
    quotas: {
      bookProjects: 1,
      aiChecks: 3,
      storageMb: 500,
      teamMembers: 1,
    },
    sacCode: '998431',
    isPopular: false,
    isActive: true,
  },
  {
    id: 'individual_author',
    name: 'Individual Author Pro',
    badge: 'Most Popular',
    description: 'Full publishing suite for independent professors, researchers, and academic authors.',
    interval: 'one_time',
    priceInr: 4999,
    priceUsd: 69,
    features: [
      '1 Book project with registered ISBN & DOI (Crossref)',
      'AI-assisted copyediting & Qrate formatting audit',
      '2 Free rounds of editorial revisions',
      'Public flip-book with AI audio summary in Hindi & English',
      'High-resolution PDF & EPUB generation',
      'Global royalty distribution & author dashboard',
    ],
    quotas: {
      bookProjects: 1,
      aiChecks: 10,
      storageMb: 2000,
      teamMembers: 3,
    },
    sacCode: '998431',
    isPopular: true,
    isActive: true,
  },
  {
    id: 'academic_institution',
    name: 'Academic Institution',
    badge: 'University & Faculty',
    description: 'Yearly subscription for universities, research departments, and academic societies publishing multiple conference volumes and journals.',
    interval: 'yearly',
    priceInr: 49999,
    priceUsd: 599,
    features: [
      '25 Book projects per year with institutional imprint',
      'Institutional reviewer & editor management portal',
      'Uncapped similarity & plagiarism checks across manuscripts',
      'Custom university landing page and repository sync',
      'Bulk author certificate generator',
      'Priority editorial desk support',
    ],
    quotas: {
      bookProjects: 25,
      aiChecks: 150,
      storageMb: 25000,
      teamMembers: 20,
    },
    sacCode: '998431',
    isPopular: false,
    isActive: true,
  },
  {
    id: 'enterprise_publisher',
    name: 'Enterprise Publisher',
    badge: 'Press & Consortia',
    description: 'Custom turnkey publishing infrastructure for large university presses and global research consortia.',
    interval: 'yearly',
    priceInr: 149999,
    priceUsd: 1799,
    features: [
      'Unlimited book projects with dedicated ISBN allocation pool',
      'White-label portal with custom domain & custom styling',
      'Full audiobook production for all approved books',
      'Multi-lingual translation add-on included',
      'Dedicated account manager & 99.9% uptime SLA',
      'Direct ERP & library automated feed (OAI-PMH)',
    ],
    quotas: {
      bookProjects: -1,
      aiChecks: -1,
      storageMb: 100000,
      teamMembers: 100,
    },
    sacCode: '998431',
    isPopular: false,
    isActive: true,
  },
];

export const DEFAULT_ADDONS: AddonItem[] = [
  {
    id: 'audiobook_narration',
    name: 'Full Neural Audiobook Narration',
    category: 'audio',
    description: 'Generate studio-grade neural audio narration for all chapters in Hindi or English, published directly to the flip-book player.',
    priceInr: 2499,
    priceUsd: 35,
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'hindi_translation',
    name: 'Academic Hindi ↔ English Translation',
    category: 'editorial',
    description: 'Full manuscript translation using fine-tuned IndicTrans models with human verification checkpoints.',
    priceInr: 1999,
    priceUsd: 29,
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'press_release',
    name: 'Global Academic Newsroom & Press Release',
    category: 'marketing',
    description: 'Curated press release drafted by scholarly communications specialists and distributed to 200+ academic aggregators.',
    priceInr: 3499,
    priceUsd: 49,
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'copyright_registration',
    name: 'Official Copyright Office Legal Filing',
    category: 'legal',
    description: 'Formal submission and tracking of literary copyright registration with the Copyright Office (India) including Diary Number tracking.',
    priceInr: 4999,
    priceUsd: 69,
    sacCode: '998431',
    isActive: true,
  },
  {
    id: 'hardcover_print_pack',
    name: 'Hardcover Presentation Pack (10 Copies)',
    category: 'print',
    description: 'Deluxe case-bound hardcovers with gold foil embossing delivered to your institution or home address.',
    priceInr: 7999,
    priceUsd: 99,
    sacCode: '998431',
    isActive: true,
  },
];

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

export interface CalculateTaxParams {
  taxableAmount: number;
  buyerCountry?: string;
  buyerStateCode?: string;
  buyerGstin?: string;
  sacCode?: string;
}

export function calculateGstBreakdown({
  taxableAmount,
  buyerCountry = 'IN',
  buyerStateCode,
  buyerGstin,
  sacCode = '998431',
}: CalculateTaxParams): GstTaxBreakdown {
  const roundedTaxable = Math.round(taxableAmount * 100) / 100;
  const country = (buyerCountry || 'IN').toUpperCase();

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

  let resolvedState = '07';
  if (buyerGstin && buyerGstin.length >= 2) {
    resolvedState = buyerGstin.substring(0, 2);
  } else if (buyerStateCode) {
    resolvedState = buyerStateCode.padStart(2, '0');
  }

  const isIntraState = resolvedState === '07'; // Seller in Delhi (07)

  if (isIntraState) {
    const cgstAmount = Math.round(roundedTaxable * 0.09 * 100) / 100;
    const sgstAmount = Math.round(roundedTaxable * 0.09 * 100) / 100;
    const totalTax = Math.round((cgstAmount + sgstAmount) * 100) / 100;
    return {
      taxableAmount: roundedTaxable,
      cgstRate: 9,
      cgstAmount,
      sgstRate: 9,
      sgstAmount,
      igstRate: 0,
      igstAmount: 0,
      totalTaxAmount: totalTax,
      totalInvoiceAmount: Math.round((roundedTaxable + totalTax) * 100) / 100,
      taxType: 'intra_state',
      placeOfSupply: `${INDIAN_STATES[resolvedState] || 'Delhi'} (${resolvedState})`,
      hsnSacCode: sacCode,
    };
  } else {
    const igstAmount = Math.round(roundedTaxable * 0.18 * 100) / 100;
    return {
      taxableAmount: roundedTaxable,
      cgstRate: 0,
      cgstAmount: 0,
      sgstRate: 0,
      sgstAmount: 0,
      igstRate: 18,
      igstAmount,
      totalTaxAmount: igstAmount,
      totalInvoiceAmount: Math.round((roundedTaxable + igstAmount) * 100) / 100,
      taxType: 'inter_state',
      placeOfSupply: `${INDIAN_STATES[resolvedState] || 'Unknown State'} (${resolvedState})`,
      hsnSacCode: sacCode,
    };
  }
}

