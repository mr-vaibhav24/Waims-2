import { BlankBook, BookSection } from '@waims/types';

export interface BookCapacityReport {
  capacityPages: number;
  usedPages: number;
  reservedPages: number;
  remainingPages: number;
  percentFull: number;
  isFull: boolean;
  statusRecommendation: 'open' | 'full';
  sections: Array<{
    id: string;
    title: string;
    allocatedPages: number;
    usedPages: number;
    remainingPages: number;
    percentFull: number;
  }>;
}

export class CapacityService {
  /**
   * Computes a full real-time capacity and space allocation report for a book.
   */
  public static calculateCapacity(book: BlankBook): BookCapacityReport {
    const totalAllocated = book.capacityPages;
    const used = book.usedPages ?? 0;
    const reserved = book.reservedPages ?? 0;
    const totalCommitted = used + reserved;
    const remaining = Math.max(0, totalAllocated - totalCommitted);
    const percentFull = Math.min(100, Math.round((totalCommitted / Math.max(1, totalAllocated)) * 100));
    const isFull = remaining <= 0;

    const sections = (book.sections || []).map((sec: BookSection) => {
      const secUsed = sec.usedPages ?? 0;
      const secRemaining = Math.max(0, sec.allocatedPages - secUsed);
      const secPercent = Math.min(100, Math.round((secUsed / Math.max(1, sec.allocatedPages)) * 100));
      return {
        id: sec.id,
        title: sec.title,
        allocatedPages: sec.allocatedPages,
        usedPages: secUsed,
        remainingPages: secRemaining,
        percentFull: secPercent,
      };
    });

    return {
      capacityPages: totalAllocated,
      usedPages: used,
      reservedPages: reserved,
      remainingPages: remaining,
      percentFull,
      isFull,
      statusRecommendation: isFull ? 'full' : 'open',
      sections,
    };
  }

  /**
   * Evaluates whether a proposed chapter can fit in the book and in its target section.
   */
  public static canAccommodate(
    book: BlankBook,
    pageCount: number,
    sectionId?: string
  ): { allowed: boolean; reason?: string } {
    if (pageCount <= 0) {
      return { allowed: false, reason: 'Page count must be greater than zero' };
    }

    if (book.status === 'launched') {
      return { allowed: false, reason: 'Book has already launched and is closed to new placements' };
    }

    const { remainingPages } = this.calculateCapacity(book);
    if (pageCount > remainingPages) {
      return {
        allowed: false,
        reason: `Insufficient space: requested ${pageCount} pages, but only ${remainingPages} pages remaining`,
      };
    }

    if (sectionId) {
      const section = book.sections.find((s) => s.id === sectionId);
      if (!section) {
        return { allowed: false, reason: `Target section ${sectionId} not found in this book` };
      }
      const secRemaining = Math.max(0, section.allocatedPages - (section.usedPages ?? 0));
      if (pageCount > secRemaining) {
        return {
          allowed: false,
          reason: `Insufficient space in section "${section.title}": requested ${pageCount} pages, but section has only ${secRemaining} pages remaining`,
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Calculates acceptance rate percentage from submitted and accepted counts.
   */
  public static calculateAcceptanceRate(totalReceived: number, totalAccepted: number): number {
    if (totalReceived <= 0) return 0;
    return Math.min(100, Math.round((totalAccepted / totalReceived) * 100));
  }
}

