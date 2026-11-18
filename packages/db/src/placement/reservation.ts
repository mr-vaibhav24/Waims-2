import crypto from 'node:crypto';
import {
  type PlacementReservation,
  type CreatePlacementReservationRequest,
  type UserContext,
} from '@waims/types';
import { defaultBlankBookStore, BlankBookStore } from '../blank-books/store';
import { CapacityService } from '../blank-books/capacity';
import { logAuditEvent } from '../audit';

export class PlacementReservationService {
  private reservations = new Map<string, PlacementReservation>();

  constructor(private bookStore: BlankBookStore = defaultBlankBookStore) {}

  /**
   * Reserves a placement slot for 72 hours (3 days), locking capacity in the volume.
   * Security OWASP A06: Enforces minimum Qrate threshold on server-side.
   */
  public async createReservation(
    req: CreatePlacementReservationRequest,
    actor: UserContext
  ): Promise<PlacementReservation> {
    const book = this.bookStore.getBook(req.bookId);
    if (!book) {
      throw new Error(`Blank book ${req.bookId} not found`);
    }

    if (book.status === 'launched') {
      throw new Error('This volume has already launched and is closed to new placements');
    }

    // Security check: minimum Qrate score must be met (money alone cannot buy placement)
    if (req.qrateScore < book.minQrateScore) {
      throw new Error(
        `Qrate score (${req.qrateScore}) does not meet the minimum requirement of ${book.minQrateScore} for this volume`
      );
    }

    // Check available uncommitted pages
    const availablePages = Math.max(0, book.capacityPages - (book.usedPages + book.reservedPages));
    if (availablePages < req.estimatedPages) {
      throw new Error(
        `Insufficient space: requested ${req.estimatedPages} pages, but only ${availablePages} uncommitted pages remaining in this volume`
      );
    }

    // Check section capacity if section specified
    if (req.sectionId) {
      const section = book.sections.find((s) => s.id === req.sectionId);
      if (!section) {
        throw new Error(`Section ${req.sectionId} not found in book ${book.id}`);
      }
      const secAvailable = Math.max(0, section.allocatedPages - section.usedPages);
      if (secAvailable < req.estimatedPages) {
        throw new Error(
          `Insufficient space in section "${section.title}": requested ${req.estimatedPages} pages, but only ${secAvailable} pages remaining`
        );
      }
    }

    // Check for existing active pending reservation for this chapter
    const existing = Array.from(this.reservations.values()).find(
      (r) => r.chapterId === req.chapterId && r.bookId === req.bookId && r.status === 'pending'
    );
    if (existing) {
      const isExpired = new Date() > new Date(existing.expiresAt);
      if (!isExpired) {
        return existing; // Return active pending reservation
      } else {
        existing.status = 'expired';
      }
    }

    const id = `res-${crypto.randomUUID()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 72 * 60 * 60 * 1000); // 72 hours lock

    const reservation: PlacementReservation = {
      id,
      chapterId: req.chapterId,
      bookId: book.id,
      sectionId: req.sectionId,
      userId: actor.id,
      reservedPages: req.estimatedPages,
      feeInr: book.priceInr,
      feeUsd: book.priceUsd,
      status: 'pending',
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    // Lock capacity in book
    book.reservedPages += req.estimatedPages;
    const cap = CapacityService.calculateCapacity(book);
    book.remainingPages = cap.remainingPages;
    book.percentFull = cap.percentFull;
    book.updatedAt = now.toISOString();

    this.reservations.set(id, reservation);

    await logAuditEvent({
      userId: actor.id,
      action: 'placement_reserved',
      resourceType: 'placement_reservation',
      resourceId: id,
      details: {
        chapterId: req.chapterId,
        bookId: book.id,
        reservedPages: req.estimatedPages,
        feeInr: book.priceInr,
        expiresAt: reservation.expiresAt,
      },
    });

    return reservation;
  }

  /**
   * Confirms a placement reservation after successful payment, committing reserved pages to used pages.
   */
  public async confirmReservation(
    reservationId: string,
    paymentOrderId: string,
    actor?: UserContext
  ): Promise<PlacementReservation> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new Error(`Reservation ${reservationId} not found`);
    }

    // Check expiration
    if (reservation.status === 'expired' || new Date() > new Date(reservation.expiresAt)) {
      reservation.status = 'expired';
      throw new Error('Reservation has expired and cannot be confirmed. Please reserve a new slot.');
    }

    if (reservation.status !== 'pending') {
      throw new Error(`Reservation cannot be confirmed because status is ${reservation.status}`);
    }

    const book = this.bookStore.getBook(reservation.bookId);
    if (!book) {
      throw new Error(`Blank book ${reservation.bookId} not found`);
    }

    const now = new Date().toISOString();
    reservation.status = 'confirmed';
    reservation.confirmedAt = now;
    reservation.paymentOrderId = paymentOrderId;

    // Release the reservedPages hold from book
    book.reservedPages = Math.max(0, book.reservedPages - reservation.reservedPages);

    // Commit pages into usedPages and record accepted chapter in book & section
    await this.bookStore.recordSubmissionDecision(
      book.id,
      'accepted',
      reservation.reservedPages,
      reservation.sectionId,
      reservation.chapterId
    );

    await logAuditEvent({
      userId: actor?.id || reservation.userId,
      action: 'placement_confirmed',
      resourceType: 'placement_reservation',
      resourceId: reservationId,
      details: {
        chapterId: reservation.chapterId,
        bookId: book.id,
        paymentOrderId,
        pagesCommitted: reservation.reservedPages,
      },
    });

    return reservation;
  }

  /**
   * Cancels a pending reservation and releases the locked capacity back to the volume.
   */
  public async cancelReservation(reservationId: string, actor: UserContext): Promise<PlacementReservation> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new Error(`Reservation ${reservationId} not found`);
    }

    // Security OWASP A01: only the author or an admin can cancel the reservation
    if (actor.id !== reservation.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new Error('Forbidden: You can only cancel your own reservations');
    }

    if (reservation.status === 'confirmed') {
      throw new Error('Cannot cancel a confirmed and paid placement reservation');
    }

    if (reservation.status === 'pending') {
      const book = this.bookStore.getBook(reservation.bookId);
      if (book) {
        book.reservedPages = Math.max(0, book.reservedPages - reservation.reservedPages);
        const cap = CapacityService.calculateCapacity(book);
        book.remainingPages = cap.remainingPages;
        book.percentFull = cap.percentFull;
        book.updatedAt = new Date().toISOString();
      }
    }

    reservation.status = 'cancelled';

    await logAuditEvent({
      userId: actor.id,
      action: 'placement_cancelled',
      resourceType: 'placement_reservation',
      resourceId: reservationId,
      details: {
        chapterId: reservation.chapterId,
        bookId: reservation.bookId,
        pagesReleased: reservation.reservedPages,
      },
    });

    return reservation;
  }

  /**
   * Sweeps expired reservations and releases their locked pages back to the books.
   */
  public async sweepExpiredReservations(referenceDate: Date = new Date()): Promise<number> {
    let swept = 0;

    for (const reservation of this.reservations.values()) {
      if (reservation.status === 'pending' && referenceDate > new Date(reservation.expiresAt)) {
        reservation.status = 'expired';

        const book = this.bookStore.getBook(reservation.bookId);
        if (book) {
          book.reservedPages = Math.max(0, book.reservedPages - reservation.reservedPages);
          const cap = CapacityService.calculateCapacity(book);
          book.remainingPages = cap.remainingPages;
          book.percentFull = cap.percentFull;
          book.updatedAt = new Date().toISOString();
        }

        await logAuditEvent({
          userId: reservation.userId,
          action: 'placement_expired',
          resourceType: 'placement_reservation',
          resourceId: reservation.id,
          details: {
            chapterId: reservation.chapterId,
            bookId: reservation.bookId,
            pagesReleased: reservation.reservedPages,
            expiresAt: reservation.expiresAt,
          },
        });

        swept++;
      }
    }

    return swept;
  }

  /**
   * Gets a reservation by ID.
   */
  public getReservation(id: string): PlacementReservation | null {
    return this.reservations.get(id) || null;
  }

  /**
   * Lists reservations for a user or chapter.
   */
  public listReservations(filter?: { userId?: string; chapterId?: string; bookId?: string }): PlacementReservation[] {
    return Array.from(this.reservations.values()).filter((r) => {
      if (filter?.userId && r.userId !== filter.userId) return false;
      if (filter?.chapterId && r.chapterId !== filter.chapterId) return false;
      if (filter?.bookId && r.bookId !== filter.bookId) return false;
      return true;
    });
  }

  public reset(): void {
    this.reservations.clear();
  }
}

export const defaultPlacementReservationService = new PlacementReservationService();
