import { z } from 'zod';

function isSafeLinkHref(val: string): boolean {
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const AnnouncementBarSchema = z.object({
  enabled: z.boolean().default(false),
  text: z.string().trim().max(240).default(''),
  href: z
    .string()
    .trim()
    .max(500)
    .refine(isSafeLinkHref, 'Announcement link must be a relative path or http(s) URL')
    .nullable()
    .default(null),
});
export type AnnouncementBar = z.infer<typeof AnnouncementBarSchema>;

export const SiteSettingsSchema = z.object({
  announcementBar: AnnouncementBarSchema,
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});
export type SiteSettings = z.infer<typeof SiteSettingsSchema>;

export const UpdateSiteSettingsRequestSchema = z.object({
  announcementBar: AnnouncementBarSchema,
});
export type UpdateSiteSettingsRequest = z.input<typeof UpdateSiteSettingsRequestSchema>;

export const AuthorSaleRecordSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  bookId: z.string(),
  bookTitle: z.string(),
  orderId: z.string(),
  grossAmountInr: z.number().nonnegative(),
  royaltyRatePercent: z.number().min(0).max(100),
  royaltyAmountInr: z.number().nonnegative(),
  createdAt: z.string(),
});
export type AuthorSaleRecord = z.infer<typeof AuthorSaleRecordSchema>;

export const AuthorPayoutStatusSchema = z.enum(['pending', 'processing', 'paid', 'failed']);
export type AuthorPayoutStatus = z.infer<typeof AuthorPayoutStatusSchema>;

export const AuthorPayoutRecordSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  amountInr: z.number().positive(),
  status: AuthorPayoutStatusSchema,
  referenceId: z.string().nullable(),
  periodLabel: z.string(),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
});
export type AuthorPayoutRecord = z.infer<typeof AuthorPayoutRecordSchema>;

export interface AuthorEarningsSummary {
  authorId: string;
  currency: 'INR';
  salesCount: number;
  grossSalesInr: number;
  totalRoyaltiesInr: number;
  paidOutInr: number;
  pendingPayoutInr: number;
  sales: AuthorSaleRecord[];
  payouts: AuthorPayoutRecord[];
}
