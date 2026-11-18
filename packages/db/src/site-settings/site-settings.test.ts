import { describe, it, expect, beforeEach } from 'vitest';
import { AuthorEarningsStore, SiteSettingsStore } from './store';
import { defaultAuditStore } from '../audit';

describe('Queue v6 #13: AuthorEarningsStore & SiteSettingsStore', () => {
  let earnings: AuthorEarningsStore;
  let settings: SiteSettingsStore;

  beforeEach(() => {
    earnings = new AuthorEarningsStore();
    settings = new SiteSettingsStore();
  });

  it('computes sales, royalties, paid and pending payouts strictly scoped per author', () => {
    earnings.recordSale({
      authorId: 'author-1',
      bookId: 'book-a',
      bookTitle: 'Monograph A',
      orderId: 'ord-1',
      grossAmountInr: 1000,
      royaltyRatePercent: 70,
    });
    earnings.recordSale({
      authorId: 'author-2',
      bookId: 'book-b',
      bookTitle: 'Monograph B',
      orderId: 'ord-2',
      grossAmountInr: 5000,
      royaltyRatePercent: 70,
    });
    earnings.recordPayout({
      authorId: 'author-1',
      amountInr: 400,
      status: 'paid',
      periodLabel: '2026-10',
      referenceId: 'UTR-123',
    });

    const summary1 = earnings.getEarningsForAuthor('author-1');
    expect(summary1.salesCount).toBe(1);
    expect(summary1.grossSalesInr).toBe(1000);
    expect(summary1.totalRoyaltiesInr).toBe(700);
    expect(summary1.paidOutInr).toBe(400);
    expect(summary1.pendingPayoutInr).toBe(300);

    const summary2 = earnings.getEarningsForAuthor('author-2');
    expect(summary2.salesCount).toBe(1);
    expect(summary2.totalRoyaltiesInr).toBe(3500);
    expect(summary2.pendingPayoutInr).toBe(3500);
  });

  it('updates site settings with safe URL validation and writes immutable audit logs', async () => {
    await expect(
      settings.update(
        {
          announcementBar: {
            enabled: true,
            text: 'Bad link',
            href: 'javascript:alert(1)',
          },
        },
        'admin-1'
      )
    ).rejects.toThrow();

    const updated = await settings.update(
      {
        announcementBar: {
          enabled: true,
          text: 'Submissions open for 2027 Annual Volume',
          href: '/events',
        },
      },
      'admin-1',
      '203.0.113.5'
    );

    expect(updated.announcementBar.enabled).toBe(true);
    expect(updated.announcementBar.href).toBe('/events');
    expect(updated.updatedBy).toBe('admin-1');
    expect(defaultAuditStore.query({ action: 'site_settings_updated' }).length).toBeGreaterThan(0);
  });
});
