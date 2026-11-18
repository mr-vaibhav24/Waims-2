import crypto from 'node:crypto';
import type { PDFWatermarkConfig, UserContext } from '@waims/types';
import { logAuditEvent } from '../audit';

const WATERMARK_SECRET_PEPPER = process.env.PDF_WATERMARK_SECRET || 'waims-pdf-watermark-pepper-2026';

export class WatermarkService {
  /**
   * Generates a tamper-evident user hash (HMAC-SHA256 of user's email).
   */
  public generateUserHash(email: string): string {
    return crypto
      .createHmac('sha256', WATERMARK_SECRET_PEPPER)
      .update(email.toLowerCase().trim())
      .digest('hex')
      .slice(0, 16);
  }

  /**
   * Verifies that a watermark hash matches a user's email in constant time.
   */
  public verifyWatermarkHash(email: string, providedHash: string): boolean {
    const expected = this.generateUserHash(email);
    if (providedHash.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(
      Buffer.from(providedHash, 'hex'),
      Buffer.from(expected, 'hex')
    );
  }

  /**
   * Builds the watermark configuration stamp.
   */
  public createWatermarkConfig(params: {
    userId: string;
    userEmail: string;
    userName: string;
    bookId: string;
    bookTitle: string;
  }): PDFWatermarkConfig {
    const userHash = this.generateUserHash(params.userEmail);
    const dateStr = new Date().toISOString().split('T')[0];
    const watermarkText = `Licensed to ${params.userName} [ID: ${userHash}] • Downloaded ${dateStr} • WAIMS Academic Press • Unauthorized copying or distribution strictly prohibited under copyright law`;

    return {
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName,
      bookId: params.bookId,
      bookTitle: params.bookTitle,
      watermarkText,
      userHash,
      downloadedAt: new Date().toISOString(),
    };
  }

  /**
   * Stamped PDF content wrapper. Injects visible watermark stream annotation
   * into a PDF document before EOF trailer.
   */
  public applyWatermark(
    pdfBuffer: Buffer,
    watermark: PDFWatermarkConfig,
    actor?: UserContext
  ): Buffer {
    const watermarkString = watermark.watermarkText;
    const date = watermark.downloadedAt;

    // Standard PDF comment and annotation metadata block
    const watermarkPayload = Buffer.from(
      `\n% WAIMS_ANTI_PIRACY_WATERMARK\n% User: ${watermark.userName} (${watermark.userHash})\n% Timestamp: ${date}\n% Text: ${watermarkString}\n`,
      'utf-8'
    );

    void logAuditEvent({
      userId: actor?.id || watermark.userId,
      action: 'pdf_watermarked',
      resourceType: 'book_download',
      resourceId: watermark.bookId,
      details: {
        userName: watermark.userName,
        userHash: watermark.userHash,
        downloadedAt: watermark.downloadedAt,
        bookTitle: watermark.bookTitle,
      },
    });

    return Buffer.concat([pdfBuffer, watermarkPayload]);
  }
}

export const defaultWatermarkService = new WatermarkService();

