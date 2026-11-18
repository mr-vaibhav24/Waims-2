import { describe, it, expect, beforeEach } from 'vitest';
import { defaultBlankBookStore, CapacityService } from './index';
import { defaultAuditStore } from '../audit';
import { UserContext } from '@waims/types';

describe('P1-T12: Pre-launched Blank Books Management', () => {
  const adminUser: UserContext = {
    id: '00000000-0000-0000-0000-000000000001',
    role: 'admin',
  };

  const authorUser: UserContext = {
    id: '00000000-0000-0000-0000-000000000002',
    role: 'author',
  };

  beforeEach(() => {
    defaultBlankBookStore.reset();
  });

  describe('P1-T12-S1: CRUD API & Security A01', () => {
    it('allows an administrator to create a thematic blank book', async () => {
      const book = await defaultBlankBookStore.createBook(
        {
          theme: 'Neuromorphic Computing & Spiking Neural Networks',
          title: 'Neuromorphic Architectures: From Silicon Neurons to Brain-Scale Supercomputing',
          stream: 'engineering_technology',
          language: 'en',
          capacityPages: 300,
          minQrateScore: 75,
          targetGeography: 'Global',
          priceInr: 4999,
          priceUsd: 99,
          introPage: {
            scopeCoverage: 'Analog VLSI, memristor arrays, event-based vision, and synaptic plasticity modeling.',
            promotes: 'Breakthrough ultra-low power computing architectures.',
            includes: 'Research chapters and experimental testbed reports.',
          },
          sections: [
            { id: 'sec-neuro-1', title: 'Memristive Devices', allocatedPages: 150 },
            { id: 'sec-neuro-2', title: 'Spike-Timing-Dependent Plasticity', allocatedPages: 150 },
          ],
        },
        adminUser
      );

      expect(book.id).toBeDefined();
      expect(book.slug).toBe('neuromorphic-architectures-from-silicon-neurons-to-brain-scale-supercomputing');
      expect(book.status).toBe('open');
      expect(book.remainingPages).toBe(300);
      expect(book.percentFull).toBe(0);

      // Verify retrieval by ID and by slug
      expect(defaultBlankBookStore.getBook(book.id)?.title).toBe(book.title);
      expect(defaultBlankBookStore.getBook(book.slug)?.id).toBe(book.id);
    });

    it('enforces Security A01: rejects non-admins from creating or modifying blank books', async () => {
      await expect(
        defaultBlankBookStore.createBook(
          {
            theme: 'Unauthorized Theme',
            title: 'Unauthorized Title',
            stream: 'engineering_technology',
            language: 'en',
            capacityPages: 200,
            minQrateScore: 70,
            targetGeography: 'Global',
            priceInr: 1000,
            priceUsd: 20,
            introPage: { scopeCoverage: 'None', promotes: 'None', includes: 'None' },
            sections: [{ id: 'sec-1', title: 'Sec 1', allocatedPages: 200 }],
          },
          authorUser
        )
      ).rejects.toThrow('Forbidden');

      await expect(
        defaultBlankBookStore.updateBook('bb-quantum-frontiers', { priceInr: 100 }, authorUser)
      ).rejects.toThrow('Forbidden');
    });

    it('audits status and price updates when modified by an administrator', async () => {
      const book = await defaultBlankBookStore.updateBook(
        'bb-quantum-frontiers',
        { priceInr: 5999, status: 'full' },
        adminUser
      );

      expect(book.priceInr).toBe(5999);
      expect(book.status).toBe('full');

      // Verify audit trail
      const statusAudits = defaultAuditStore.query({ action: 'editorial_decision' });
      expect(statusAudits.some((a) => a.metadataJson?.includes('book_status_changed'))).toBe(true);
      expect(statusAudits.some((a) => a.metadataJson?.includes('book_price_changed'))).toBe(true);
    });
  });

  describe('P1-T12-S3: Capacity Calculation Service', () => {
    it('computes accurate volume and section capacity percentages', () => {
      const quantumBook = defaultBlankBookStore.getBook('bb-quantum-frontiers');
      expect(quantumBook).not.toBeNull();

      const cap = CapacityService.calculateCapacity(quantumBook!);
      expect(cap.capacityPages).toBe(300);
      expect(cap.usedPages).toBe(180);
      expect(cap.reservedPages).toBe(45);
      expect(cap.remainingPages).toBe(75);
      expect(cap.percentFull).toBe(75);
      expect(cap.isFull).toBe(false);

      // Section checks
      expect(cap.sections[0].allocatedPages).toBe(100);
      expect(cap.sections[0].usedPages).toBe(75);
      expect(cap.sections[0].remainingPages).toBe(25);
    });

    it('validates whether incoming chapters fit within remaining capacity', () => {
      const quantumBook = defaultBlankBookStore.getBook('bb-quantum-frontiers')!;

      // 50 pages fits overall (75 remaining) and fits in section 1 (25 remaining? No, 50 > 25)
      const sec1Check = CapacityService.canAccommodate(quantumBook, 50, 'sec-q-1');
      expect(sec1Check.allowed).toBe(false);
      expect(sec1Check.reason).toContain('Insufficient space in section');

      // 20 pages fits in section 1 (25 remaining)
      const sec1Fit = CapacityService.canAccommodate(quantumBook, 20, 'sec-q-1');
      expect(sec1Fit.allowed).toBe(true);

      // 100 pages exceeds overall book remaining (75)
      const overallCheck = CapacityService.canAccommodate(quantumBook, 100);
      expect(overallCheck.allowed).toBe(false);
      expect(overallCheck.reason).toContain('Insufficient space: requested 100 pages, but only 75 pages remaining');
    });
  });

  describe('P1-T12-S4: Status Workflow & Acceptance Rate Analytics', () => {
    it('records accepted submissions, updates sections, and auto-transitions status to full when capacity exhausts', async () => {
      // Create a small book with 50 pages capacity
      const book = await defaultBlankBookStore.createBook(
        {
          theme: 'Edge Robotics',
          title: 'Edge Robotics and Real-Time Kinematics',
          stream: 'engineering_technology',
          language: 'en',
          capacityPages: 50,
          minQrateScore: 70,
          targetGeography: 'Global',
          priceInr: 2999,
          priceUsd: 59,
          introPage: { scopeCoverage: 'Micro-robotics', promotes: 'Autonomy', includes: 'Chapters' },
          sections: [{ id: 'sec-rob-1', title: 'Locomotion', allocatedPages: 50 }],
        },
        adminUser
      );

      expect(book.status).toBe('open');

      // Record first accepted chapter (30 pages)
      const updated1 = await defaultBlankBookStore.recordSubmissionDecision(
        book.id,
        'accepted',
        30,
        'sec-rob-1',
        'ch-loco-1'
      );
      expect(updated1.usedPages).toBe(30);
      expect(updated1.remainingPages).toBe(20);
      expect(updated1.status).toBe('open');
      expect(updated1.acceptanceRatePercent).toBe(100); // 1 / 1

      // Record second chapter (20 pages) -> reaches 50 pages, exhausts capacity
      const updated2 = await defaultBlankBookStore.recordSubmissionDecision(
        book.id,
        'accepted',
        20,
        'sec-rob-1',
        'ch-loco-2'
      );
      expect(updated2.usedPages).toBe(50);
      expect(updated2.remainingPages).toBe(0);
      expect(updated2.percentFull).toBe(100);
      expect(updated2.status).toBe('full'); // Auto-transitioned to full!

      // Record rejected chapter
      const updated3 = await defaultBlankBookStore.recordSubmissionDecision(book.id, 'rejected');
      expect(updated3.totalSubmissionsReceived).toBe(3);
      expect(updated3.totalSubmissionsAccepted).toBe(2);
      expect(updated3.totalSubmissionsRejected).toBe(1);
      expect(updated3.acceptanceRatePercent).toBe(67); // 2 / 3 = 67%
    });

    it('launches a full book and links the event launch ID', async () => {
      // bb-microgrids-renewables is full in seed data
      const launched = await defaultBlankBookStore.launchBook(
        'bb-microgrids-renewables',
        'event-national-solar-conclave-2026',
        adminUser
      );

      expect(launched.status).toBe('launched');
      expect(launched.eventLaunchId).toBe('event-national-solar-conclave-2026');
      expect(launched.launchedAt).toBeDefined();

      // Closed to new placements once launched
      const check = CapacityService.canAccommodate(launched, 10);
      expect(check.allowed).toBe(false);
      expect(check.reason).toContain('closed to new placements');
    });
  });

  describe('P1-T12-S5: Seed Sample Themes', () => {
    it('initializes 10 production academic thematic volumes across all major streams', () => {
      const books = defaultBlankBookStore.listBooks();
      expect(books.length).toBeGreaterThanOrEqual(10);

      const streams = new Set(books.map((b) => b.stream));
      expect(streams.has('engineering_technology')).toBe(true);
      expect(streams.has('medical_health')).toBe(true);
      expect(streams.has('pure_applied_sciences')).toBe(true);
      expect(streams.has('humanities_social_sciences')).toBe(true);
      expect(streams.has('interdisciplinary')).toBe(true);

      // Verify filtering
      const medBooks = defaultBlankBookStore.listBooks({ stream: 'medical_health' });
      expect(medBooks.length).toBeGreaterThanOrEqual(2);

      const bilingualBooks = defaultBlankBookStore.listBooks({ language: 'bilingual' });
      expect(bilingualBooks.length).toBeGreaterThanOrEqual(2);
    });

    it('strictly enforces minimum Qrate requirements during chapter eligibility checks', () => {
      // bb-nanotech-theranostics requires min Qrate of 85
      const nanoBook = defaultBlankBookStore.getBook('bb-nanotech-theranostics')!;
      expect(nanoBook.minQrateScore).toBe(85);

      // Chapter with score 78 is rejected despite having space
      const lowScoreCheck = defaultBlankBookStore.checkEligibility(nanoBook.id, {
        pageCount: 20,
        qrateScore: 78,
      });
      expect(lowScoreCheck.eligible).toBe(false);
      expect(lowScoreCheck.reasons[0]).toContain('does not meet the minimum requirement of 85');

      // Chapter with score 88 and 20 pages is eligible
      const goodScoreCheck = defaultBlankBookStore.checkEligibility(nanoBook.id, {
        pageCount: 20,
        qrateScore: 88,
      });
      expect(goodScoreCheck.eligible).toBe(true);
      expect(goodScoreCheck.reasons).toEqual([]);
    });
  });
});

