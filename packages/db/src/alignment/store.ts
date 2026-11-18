import crypto from 'node:crypto';
import {
  type ChapterAlignmentResult,
  type QualityReport,
  type UserContext,
} from '@waims/types';
import { logAuditEvent } from '../audit';

function getAlignmentSecretPepper(): string {
  const configured = process.env.ALIGNMENT_STORAGE_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ALIGNMENT_STORAGE_SECRET is required in production');
  }
  return 'dev-alignment-signing-secret';
}

export interface StoredChapterAlignment {
  bookId: string;
  chapterId: string;
  result: ChapterAlignmentResult;
  qualityReport: QualityReport;
  createdAt: string;
}

export class AlignmentStore {
  private alignments = new Map<string, StoredChapterAlignment>(); // key: `${bookId}:${chapterId}`

  /**
   * Stores an alignment result, checking quality flags.
   */
  public async storeAlignment(
    bookId: string,
    chapterId: string,
    result: ChapterAlignmentResult,
    qualityReport: QualityReport,
    actor?: UserContext
  ): Promise<StoredChapterAlignment> {
    const key = `${bookId}:${chapterId}`;
    const now = new Date().toISOString();

    const stored: StoredChapterAlignment = {
      bookId,
      chapterId,
      result,
      qualityReport,
      createdAt: now,
    };

    this.alignments.set(key, stored);

    const auditAction = qualityReport.flaggedForReview ? 'alignment_flagged' : 'alignment_completed';
    await logAuditEvent({
      userId: actor?.id,
      action: auditAction,
      resourceType: 'chapter_alignment',
      resourceId: key,
      details: {
        bookId,
        chapterId,
        qualityScore: result.qualityScore,
        flaggedForReview: result.flaggedForReview,
        reviewReasons: result.reviewReasons,
        sentencesCount: result.sentences.length,
      },
    });

    return stored;
  }

  public getAlignment(bookId: string, chapterId: string): StoredChapterAlignment | null {
    return this.alignments.get(`${bookId}:${chapterId}`) || null;
  }

  public listBookAlignments(bookId: string): StoredChapterAlignment[] {
    return Array.from(this.alignments.values()).filter((a) => a.bookId === bookId);
  }

  /**
   * Generates a tamper-proof HMAC-SHA256 signed timing URL.
   */
  public generateSignedTimingUrl(bookId: string, chapterId: string, expiresInSeconds: number = 900): string {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `timing:${bookId}:${chapterId}:${expires}`;
    const sig = crypto.createHmac('sha256', getAlignmentSecretPepper()).update(payload).digest('hex');
    return `/api/audio/books/${encodeURIComponent(bookId)}/timings/${encodeURIComponent(chapterId)}?expires=${expires}&sig=${sig}`;
  }

  /**
   * Verifies an HMAC-SHA256 signed timing request.
   */
  public verifySignedTimingUrl(bookId: string, chapterId: string, expires: number, signature: string): boolean {
    const now = Math.floor(Date.now() / 1000);
    if (now > expires) {
      return false; // Expired
    }

    const payload = `timing:${bookId}:${chapterId}:${expires}`;
    const expectedSig = crypto.createHmac('sha256', getAlignmentSecretPepper()).update(payload).digest('hex');

    if (signature.length !== expectedSig.length) {
      return false;
    }

    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSig, 'hex'));
  }

  public reset(): void {
    this.alignments.clear();
  }
}

export const defaultAlignmentStore = new AlignmentStore();
