import crypto from 'node:crypto';
import {
  UpdateSiteSettingsRequestSchema,
  type AuthorEarningsSummary,
  type AuthorPayoutRecord,
  type AuthorPayoutStatus,
  type AuthorSaleRecord,
  type SiteSettings,
  type UpdateSiteSettingsRequest,
} from '@waims/types';
import { logAuditEvent } from '../audit';

export class AuthorEarningsStore {
  private sales: AuthorSaleRecord[] = [];
  private payouts: AuthorPayoutRecord[] = [];

  public recordSale(input: {
    authorId: string;
    bookId: string;
    bookTitle: string;
    orderId: string;
    grossAmountInr: number;
    royaltyRatePercent?: number;
  }): AuthorSaleRecord {
    const rate = input.royaltyRatePercent ?? 70;
    const royaltyAmountInr = Math.round((input.grossAmountInr * rate) / 100);
    const rec: AuthorSaleRecord = {
      id: crypto.randomUUID(),
      authorId: input.authorId,
      bookId: input.bookId,
      bookTitle: input.bookTitle,
      orderId: input.orderId,
      grossAmountInr: input.grossAmountInr,
      royaltyRatePercent: rate,
      royaltyAmountInr,
      createdAt: new Date().toISOString(),
    };
    this.sales.unshift(rec);
    return rec;
  }

  public recordPayout(input: {
    authorId: string;
    amountInr: number;
    status: AuthorPayoutStatus;
    periodLabel: string;
    referenceId?: string | null;
  }): AuthorPayoutRecord {
    const now = new Date().toISOString();
    const rec: AuthorPayoutRecord = {
      id: crypto.randomUUID(),
      authorId: input.authorId,
      amountInr: input.amountInr,
      status: input.status,
      referenceId: input.referenceId ?? null,
      periodLabel: input.periodLabel,
      createdAt: now,
      paidAt: input.status === 'paid' ? now : null,
    };
    this.payouts.unshift(rec);
    return rec;
  }

  public getEarningsForAuthor(authorId: string): AuthorEarningsSummary {
    const authorSales = this.sales.filter((s) => s.authorId === authorId);
    const authorPayouts = this.payouts.filter((p) => p.authorId === authorId);

    const grossSalesInr = authorSales.reduce((acc, s) => acc + s.grossAmountInr, 0);
    const totalRoyaltiesInr = authorSales.reduce((acc, s) => acc + s.royaltyAmountInr, 0);
    const paidOutInr = authorPayouts
      .filter((p) => p.status === 'paid')
      .reduce((acc, p) => acc + p.amountInr, 0);
    const pendingPayoutInr = Math.max(0, totalRoyaltiesInr - paidOutInr);

    return {
      authorId,
      currency: 'INR',
      salesCount: authorSales.length,
      grossSalesInr,
      totalRoyaltiesInr,
      paidOutInr,
      pendingPayoutInr,
      sales: authorSales,
      payouts: authorPayouts,
    };
  }

  public clear(): void {
    this.sales = [];
    this.payouts = [];
  }
}

export class SiteSettingsStore {
  private settings: SiteSettings = {
    announcementBar: {
      enabled: false,
      text: '',
      href: null,
    },
    updatedAt: new Date(0).toISOString(),
    updatedBy: null,
  };

  public get(): SiteSettings {
    return {
      announcementBar: { ...this.settings.announcementBar },
      updatedAt: this.settings.updatedAt,
      updatedBy: this.settings.updatedBy,
    };
  }

  public async update(
    input: UpdateSiteSettingsRequest,
    actorId: string,
    ipAddress?: string
  ): Promise<SiteSettings> {
    const parsed = UpdateSiteSettingsRequestSchema.parse(input);
    const previous = this.get();

    this.settings = {
      announcementBar: {
        enabled: parsed.announcementBar.enabled,
        text: parsed.announcementBar.text,
        href: parsed.announcementBar.href,
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    };

    await logAuditEvent({
      userId: actorId,
      action: 'site_settings_updated',
      resourceType: 'site_settings',
      resourceId: 'global',
      details: {
        previous: previous.announcementBar,
        next: this.settings.announcementBar,
      },
      ipAddress,
    });

    return this.get();
  }

  public reset(): void {
    this.settings = {
      announcementBar: {
        enabled: false,
        text: '',
        href: null,
      },
      updatedAt: new Date(0).toISOString(),
      updatedBy: null,
    };
  }
}

const g_earnings = globalThis as unknown as {
  __waimsAuthorEarningsStore?: AuthorEarningsStore;
  __waimsSiteSettingsStore?: SiteSettingsStore;
};

export const defaultAuthorEarningsStore: AuthorEarningsStore =
  (g_earnings.__waimsAuthorEarningsStore ??= new AuthorEarningsStore());

export const defaultSiteSettingsStore: SiteSettingsStore =
  (g_earnings.__waimsSiteSettingsStore ??= new SiteSettingsStore());
