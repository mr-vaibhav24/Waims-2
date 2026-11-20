import { describe, expect, it } from 'vitest';
import {
  isDemoSeedAllowed,
  seedDemoDataThroughStores,
} from './demo-seed';
import { defaultEditorProfileStore } from '../editor-profiles/store';
import { defaultEditorialDeskEngine } from '../editorial-desk/engine';
import { defaultAcceptanceCertificateStore } from '../acceptance-certificate/engine';
import { defaultPublicEventStore, defaultConsultationBookingStore } from '../scheduling-store';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';

describe('S3: One-command Demo Data Seeding (seedDemoDataThroughStores)', () => {
  it('strictly guards against running in production or CI production deploys', () => {
    // Normal dev is allowed
    expect(isDemoSeedAllowed({ NODE_ENV: 'development' })).toBe(true);
    expect(isDemoSeedAllowed({})).toBe(true);

    // Production without force flag is denied
    expect(isDemoSeedAllowed({ NODE_ENV: 'production' })).toBe(false);
    expect(isDemoSeedAllowed({ WAIMS_ENVIRONMENT: 'production' })).toBe(false);

    // Production with explicit force flag is allowed
    expect(isDemoSeedAllowed({ NODE_ENV: 'production', WAIMS_FORCE_DEMO: '1' })).toBe(true);

    // Production in CI deployment is permanently denied even with force flag
    expect(
      isDemoSeedAllowed({
        NODE_ENV: 'production',
        CI: 'true',
        WAIMS_FORCE_DEMO: '1',
      })
    ).toBe(false);
    expect(
      isDemoSeedAllowed({
        NODE_ENV: 'production',
        GITHUB_ACTIONS: 'true',
        WAIMS_FORCE_DEMO: '1',
      })
    ).toBe(false);
  });

  it('throws an error if executed in unauthorized production environment', async () => {
    await expect(
      seedDemoDataThroughStores({ NODE_ENV: 'production' })
    ).rejects.toThrow('Demo data seeding refused');
  });

  it('creates 2 junior + 1 senior editor with DEMO prefix and verified roles', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    expect(result.success).toBe(true);
    expect(result.counts.seniorEditors).toBeGreaterThanOrEqual(1);
    expect(result.counts.juniorEditors).toBeGreaterThanOrEqual(2);

    const senior = defaultEditorProfileStore.getEditor(result.details.seniorEditorId);
    expect(senior).not.toBeNull();
    expect(senior?.tier).toBe('senior');
    expect(senior?.displayName).toContain('DEMO ·');

    const junior1 = defaultEditorProfileStore.getEditor(result.details.juniorEditorIds[0]);
    expect(junior1).not.toBeNull();
    expect(junior1?.tier).toBe('junior');
    expect(junior1?.displayName).toContain('DEMO ·');
  });

  it('populates desk tickets in every column: new, junior_review, senior_review, changes_requested, approved, rejected', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    const cols = result.counts.deskTicketsByColumn;

    expect(cols['new']).toBeGreaterThanOrEqual(1);
    expect(cols['junior_review']).toBeGreaterThanOrEqual(1);
    expect(cols['senior_review']).toBeGreaterThanOrEqual(1);
    expect(cols['changes_requested']).toBeGreaterThanOrEqual(1);
    expect(cols['approved']).toBeGreaterThanOrEqual(1);
    expect(cols['rejected']).toBeGreaterThanOrEqual(1);

    const board = defaultEditorialDeskEngine.getBoard();
    for (const tickets of Object.values(board)) {
      for (const t of tickets) {
        if (Object.values(result.details.ticketIds).includes(t.id)) {
          expect(t.title).toContain('DEMO ·');
        }
      }
    }
  });

  it('creates one active certificate and one revoked certificate with public verification', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    expect(result.counts.certificates.active).toBeGreaterThanOrEqual(1);
    expect(result.counts.certificates.revoked).toBeGreaterThanOrEqual(1);

    const activeVerify = defaultAcceptanceCertificateStore.verifyPublic(
      result.details.activeCertRegNo
    );
    expect(activeVerify).not.toBeNull();
    expect(activeVerify?.valid).toBe(true);
    expect(activeVerify?.status).toBe('active');
    expect(activeVerify?.title).toContain('DEMO ·');

    const revokedVerify = defaultAcceptanceCertificateStore.verifyPublic(
      result.details.revokedCertRegNo
    );
    expect(revokedVerify).not.toBeNull();
    expect(revokedVerify?.valid).toBe(false);
    expect(revokedVerify?.status).toBe('revoked');
    expect(revokedVerify?.revocationReason).toContain('Plagiarism');
  });

  it('creates one public event with multiple categories', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    const ev = defaultPublicEventStore.getBySlug(result.details.eventSlug, true);
    expect(ev).not.toBeNull();
    expect(ev?.status).toBe('published');
    expect(ev?.title).toContain('DEMO ·');

    const categories = defaultPublicEventStore.listCategories(result.details.eventSlug, true);
    expect(categories).not.toBeNull();
    expect(categories!.length).toBeGreaterThanOrEqual(3);
    for (const cat of categories!) {
      expect(cat.name).toContain('DEMO ·');
    }
  });

  it('creates 3 consultation bookings with confirmed status', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    expect(result.counts.consultationBookings).toBe(3);
    expect(result.details.bookingIds).toHaveLength(3);

    for (const id of result.details.bookingIds) {
      const b = defaultConsultationBookingStore.getBookingForUser(id, { id: 'admin', role: 'admin' });
      expect(b).not.toBeNull();
      expect(b?.status).toBe('confirmed');
      expect(b?.guestName).toContain('DEMO ·');
      expect(b?.notes).toContain('DEMO ·');
    }
  });

  it('registers one free and one paid published book with chapters and downloads enabled', async () => {
    const result = await seedDemoDataThroughStores({ NODE_ENV: 'development' });
    const freeBook = defaultDownloadsPrintStore.getBook(result.details.freeBookId);
    expect(freeBook).not.toBeNull();
    expect(freeBook?.isPaid).toBe(false);
    expect(freeBook?.allowDownload).toBe(true);
    expect(freeBook?.title).toContain('DEMO ·');
    expect(freeBook?.chapters.length).toBeGreaterThanOrEqual(3);
    for (const ch of freeBook!.chapters) {
      expect(ch.title).toContain('DEMO ·');
    }

    const paidBook = defaultDownloadsPrintStore.getBook(result.details.paidBookId);
    expect(paidBook).not.toBeNull();
    expect(paidBook?.isPaid).toBe(true);
    expect(paidBook?.allowDownload).toBe(true);
    expect(paidBook?.title).toContain('DEMO ·');
    expect(paidBook?.chapters.length).toBeGreaterThanOrEqual(3);
    for (const ch of paidBook!.chapters) {
      expect(ch.title).toContain('DEMO ·');
    }
  });
});
