import { describe, it, expect, beforeEach } from 'vitest';
import { defaultBlankBookStore } from '../blank-books/store';
import { MatchingEngine } from './matching';
import { PlacementReservationService } from './reservation';
import { IndividualBookService } from './individual-book';
import { defaultAuditStore } from '../audit';
import type { UserContext } from '@waims/types';

describe('P2-T16 · Book Placement Engine', () => {
  let matchingEngine: MatchingEngine;
  let reservationService: PlacementReservationService;
  let individualBookService: IndividualBookService;

  const authorActor: UserContext = {
    id: 'user-author-123',
    role: 'author',
  };

  const maliciousActor: UserContext = {
    id: 'user-stranger-999',
    role: 'author',
  };

  beforeEach(() => {
    defaultBlankBookStore.reset();
    matchingEngine = new MatchingEngine(defaultBlankBookStore);
    reservationService = new PlacementReservationService(defaultBlankBookStore);
    individualBookService = new IndividualBookService();
  });

  describe('P2-T16-S1: Matching and Eligibility Engine', () => {
    it('ranks eligible thematic books by stream, topic keywords, language, and geography', () => {
      const recommendations = matchingEngine.recommendBooks({
        chapterId: 'chap-ai-ethics',
        title: 'Deep Learning Architectures and Explainable AI in Cloud Computing',
        stream: 'engineering_technology',
        topicKeywords: ['neural networks', 'transformers', 'quantum', 'computing'],
        language: 'en',
        targetGeography: 'India & South Asia',
        estimatedPages: 16,
        qrateScore: 88,
      });

      expect(recommendations.length).toBeGreaterThan(0);
      const top = recommendations[0];
      expect(top.isEligible).toBe(true);
      expect(top.stream).toBe('engineering_technology');
      expect(top.matchScore).toBeGreaterThan(60);
      expect(top.matchDetails.streamMatch).toBe(true);
      expect(top.sections.length).toBeGreaterThan(0);
    });

    it('strictly enforces minimum Qrate threshold on server-side (OWASP A06: quality gate)', () => {
      // Find a book with minimum Qrate 85 (e.g. Pure & Applied Sciences or Advanced Engineering)
      const highBarBook = defaultBlankBookStore.listBooks().find((b) => b.minQrateScore >= 80);
      expect(highBarBook).toBeDefined();

      const recommendations = matchingEngine.recommendBooks({
        chapterId: 'chap-low-score',
        title: 'Basic Chemistry Laboratory Notes',
        stream: highBarBook!.stream,
        topicKeywords: ['chemistry'],
        language: 'en',
        targetGeography: 'India & South Asia',
        estimatedPages: 15,
        qrateScore: 65, // Below highBarBook.minQrateScore
      });

      const targetRec = recommendations.find((r) => r.bookId === highBarBook!.id);
      expect(targetRec).toBeDefined();
      expect(targetRec!.isEligible).toBe(false);
      expect(targetRec!.ineligibilityReasons[0]).toContain('does not meet the minimum requirement');
    });

    it('marks books with insufficient remaining capacity as ineligible', () => {
      const book = defaultBlankBookStore.listBooks()[0];

      // Request more pages than total book capacity
      const recommendations = matchingEngine.recommendBooks({
        chapterId: 'chap-huge-thesis',
        title: 'Encyclopedic Treatise on Modern Architecture',
        stream: book.stream,
        topicKeywords: [],
        language: 'en',
        targetGeography: 'Global',
        estimatedPages: 500, // Exceeds 300-350 page book capacity
        qrateScore: 95,
      });

      const targetRec = recommendations.find((r) => r.bookId === book.id);
      expect(targetRec).toBeDefined();
      expect(targetRec!.isEligible).toBe(false);
      expect(targetRec!.ineligibilityReasons[0]).toContain('Insufficient volume capacity');
    });
  });

  describe('P2-T16-S3: 72-Hour Reservation & Expiry Service', () => {
    it('creates a 72-hour placement reservation and locks volume capacity', async () => {
      const book = defaultBlankBookStore.listBooks().find((b) => b.status === 'open')!;
      const initialRemaining = book.remainingPages;
      const initialReserved = book.reservedPages;

      const reservation = await reservationService.createReservation(
        {
          chapterId: 'chap-res-1',
          bookId: book.id,
          sectionId: book.sections[0]?.id,
          estimatedPages: 20,
          qrateScore: 90,
        },
        authorActor
      );

      expect(reservation.status).toBe('pending');
      expect(reservation.reservedPages).toBe(20);
      expect(reservation.userId).toBe(authorActor.id);

      // Verify expiration is 72 hours from creation
      const createdTime = new Date(reservation.createdAt).getTime();
      const expiresTime = new Date(reservation.expiresAt).getTime();
      const diffHours = (expiresTime - createdTime) / (1000 * 60 * 60);
      expect(Math.round(diffHours)).toBe(72);

      // Capacity should be locked in book
      const updatedBook = defaultBlankBookStore.getBook(book.id)!;
      expect(updatedBook.reservedPages).toBe(initialReserved + 20);
      expect(updatedBook.remainingPages).toBe(initialRemaining - 20);
    });

    it('rejects reservation if author Qrate is below book minimum requirement (OWASP A06)', async () => {
      const book = defaultBlankBookStore.listBooks().find((b) => b.minQrateScore >= 80)!;

      await expect(
        reservationService.createReservation(
          {
            chapterId: 'chap-bypass-attempt',
            bookId: book.id,
            estimatedPages: 15,
            qrateScore: 60, // Insufficient score
          },
          authorActor
        )
      ).rejects.toThrow(/does not meet the minimum requirement/);
    });

    it('confirms placement reservation upon payment, committing reserved pages to used pages', async () => {
      const book = defaultBlankBookStore.listBooks()[0];
      const section = book.sections[0];
      const initialReserved = book.reservedPages;
      const initialUsed = book.usedPages;
      const secInitialUsed = section.usedPages;

      const reservation = await reservationService.createReservation(
        {
          chapterId: 'chap-paid-1',
          bookId: book.id,
          sectionId: section.id,
          estimatedPages: 18,
          qrateScore: 85,
        },
        authorActor
      );

      const updatedAfterRes = defaultBlankBookStore.getBook(book.id)!;
      expect(updatedAfterRes.reservedPages).toBe(initialReserved + 18);
      expect(updatedAfterRes.usedPages).toBe(initialUsed);

      // Confirm with payment order ID
      const confirmed = await reservationService.confirmReservation(
        reservation.id,
        'order_gokwik_123456',
        authorActor
      );

      expect(confirmed.status).toBe('confirmed');
      expect(confirmed.paymentOrderId).toBe('order_gokwik_123456');

      // Book capacity should now show reserved released and used committed
      const bookAfterConfirm = defaultBlankBookStore.getBook(book.id)!;
      expect(bookAfterConfirm.reservedPages).toBe(initialReserved);
      expect(bookAfterConfirm.usedPages).toBe(initialUsed + 18);

      // Section should record accepted chapter
      const updatedSection = bookAfterConfirm.sections.find((s) => s.id === section.id)!;
      expect(updatedSection.usedPages).toBe(secInitialUsed + 18);
      expect(updatedSection.acceptedChapterIds).toContain('chap-paid-1');
    });

    it('sweeps expired reservations and restores available capacity to the book volume', async () => {
      const book = defaultBlankBookStore.listBooks()[0];
      const initialRemaining = book.remainingPages;
      const initialReserved = book.reservedPages;

      const reservation = await reservationService.createReservation(
        {
          chapterId: 'chap-expire-test',
          bookId: book.id,
          estimatedPages: 25,
          qrateScore: 85,
        },
        authorActor
      );

      expect(defaultBlankBookStore.getBook(book.id)!.reservedPages).toBe(initialReserved + 25);

      // Simulate time advance 73 hours later
      const pastExpiryDate = new Date(Date.now() + 73 * 60 * 60 * 1000);
      const sweptCount = await reservationService.sweepExpiredReservations(pastExpiryDate);

      expect(sweptCount).toBe(1);

      const expiredRes = reservationService.getReservation(reservation.id)!;
      expect(expiredRes.status).toBe('expired');

      // Capacity should be released back
      const bookAfterSweep = defaultBlankBookStore.getBook(book.id)!;
      expect(bookAfterSweep.reservedPages).toBe(initialReserved);
      expect(bookAfterSweep.remainingPages).toBe(initialRemaining);

      // Attempting to confirm an expired reservation must fail
      await expect(
        reservationService.confirmReservation(reservation.id, 'order_late_999')
      ).rejects.toThrow(/Reservation has expired/);
    });

    it('allows author to cancel reservation and restores volume capacity (OWASP A01)', async () => {
      const book = defaultBlankBookStore.listBooks()[0];
      const initialReserved = book.reservedPages;

      const reservation = await reservationService.createReservation(
        {
          chapterId: 'chap-cancel-me',
          bookId: book.id,
          estimatedPages: 14,
          qrateScore: 82,
        },
        authorActor
      );

      // Another user cannot cancel author's reservation
      await expect(
        reservationService.cancelReservation(reservation.id, maliciousActor)
      ).rejects.toThrow(/Forbidden/);

      // Author cancels
      const cancelled = await reservationService.cancelReservation(reservation.id, authorActor);
      expect(cancelled.status).toBe('cancelled');

      // Capacity restored
      expect(defaultBlankBookStore.getBook(book.id)!.reservedPages).toBe(initialReserved);
    });
  });

  describe('P2-T16-S4: Create Individual Standalone Book', () => {
    it('creates an individual book with custom trim size, template, and initial chapter', async () => {
      const individualBook = await individualBookService.createIndividualBook(
        {
          chapterId: 'chap-monograph-intro',
          title: 'Foundations of Modern Computational Geometry',
          subtitle: 'Algorithms and Applications',
          authorName: 'Dr. Vaibhav Sharma',
          stream: 'pure_applied_sciences',
          targetPages: 180,
          trimSize: 'royal',
          layoutTemplateId: 'academic-monograph',
          language: 'en',
          description: 'A rigorous treatise on computational geometry algorithms.',
        },
        authorActor
      );

      expect(individualBook.id).toMatch(/^ib-/);
      expect(individualBook.title).toBe('Foundations of Modern Computational Geometry');
      expect(individualBook.trimSize).toBe('royal');
      expect(individualBook.layoutTemplateId).toBe('academic-monograph');
      expect(individualBook.status).toBe('draft');
      expect(individualBook.authorId).toBe(authorActor.id);
      expect(individualBook.chapters.length).toBe(1);
      expect(individualBook.chapters[0].id).toBe('chap-monograph-intro');
      expect(individualBook.currentPages).toBe(15);
    });
  });

  describe('End-to-End Placement Workflow', () => {
    it('recommends -> reserves 72h -> confirms with payment order -> logs audit events', async () => {
      // Step 1: Request recommendations
      const recs = matchingEngine.recommendBooks({
        chapterId: 'chap-e2e-1',
        title: 'Advances in Machine Learning and Quantum Neural Systems',
        stream: 'engineering_technology',
        topicKeywords: ['quantum', 'machine learning', 'computing'],
        language: 'en',
        targetGeography: 'India & South Asia',
        estimatedPages: 22,
        qrateScore: 92,
      });

      const topBookRec = recs[0];
      expect(topBookRec.isEligible).toBe(true);

      // Step 2: Author reserves space in top matched book
      const reservation = await reservationService.createReservation(
        {
          chapterId: 'chap-e2e-1',
          bookId: topBookRec.bookId,
          sectionId: topBookRec.sections[0]?.id,
          estimatedPages: 22,
          qrateScore: 92,
        },
        authorActor
      );

      expect(reservation.status).toBe('pending');

      // Step 3: Author completes payment and confirms placement
      const confirmed = await reservationService.confirmReservation(
        reservation.id,
        'pay_rzp_order_998877',
        authorActor
      );

      expect(confirmed.status).toBe('confirmed');

      // Step 4: Verify audit logging integrity
      const recentAudits = defaultAuditStore.query({ entityType: 'placement_reservation' });
      expect(recentAudits.length).toBeGreaterThanOrEqual(2);

      const reservedAudit = recentAudits.find((a) => a.action === 'placement_reserved');
      expect(reservedAudit).toBeDefined();

      const confirmedAudit = recentAudits.find((a) => a.action === 'placement_confirmed');
      expect(confirmedAudit).toBeDefined();
    });
  });
});
