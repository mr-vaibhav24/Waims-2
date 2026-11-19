import crypto from 'node:crypto';
import {
  ORIGINAL_WORK_DECLARATION_TEXT,
  ORIGINAL_WORK_DECLARATION_VERSION,
  RequestManuscriptReviewSchema,
  UploadManuscriptRequestSchema,
  sanitizeHtml,
  type DetectedIsbnMatch,
  type ImportedChapterDraft,
  type ManuscriptMimeType,
  type ManuscriptUploadRecord,
  type RequestManuscriptReviewInput,
  type UploadManuscriptRequest,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { sniffMimeType } from '../media';
import { AutomatedChecksEngine } from '../workflow/checks';

export const MAX_MANUSCRIPT_BYTES = 25 * 1024 * 1024; // 25 MB

export class ManuscriptUploadError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ManuscriptUploadError';
    this.code = code;
    this.status = status;
  }
}

export function isValidIsbn10(digits: string): boolean {
  if (!/^\d{9}[\dX]$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const val = digits[i] === 'X' ? 10 : Number(digits[i]);
    sum += val * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(digits: string): boolean {
  if (!/^(978|979)\d{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[12]);
}

/**
 * Detects ISBN-10 and ISBN-13 identifiers in manuscript text and front matter,
 * validating ISO 2108 checksums so already-published books are flagged for editors.
 */
export function detectIsbnsInText(text: string): DetectedIsbnMatch[] {
  const matches: DetectedIsbnMatch[] = [];
  const seen = new Set<string>();

  // Match explicit ISBN-prefixed strings or standalone 978/979 ISBN-13 numbers
  const regex = /(?:ISBN(?:-1[03])?:?\s*)?((?:97[89][-\s]?)?(?:\d[-\s]?){9}[\dXx])/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const full = m[0];
    const rawCandidate = m[1].trim();
    const normalized = rawCandidate.replace(/[-\s]/g, '').toUpperCase();

    let format: 'ISBN-10' | 'ISBN-13' | null = null;
    let validChecksum = false;
    if (normalized.length === 13 && isValidIsbn13(normalized)) {
      format = 'ISBN-13';
      validChecksum = true;
    } else if (
      normalized.length === 10 &&
      /ISBN/i.test(full) &&
      isValidIsbn10(normalized)
    ) {
      format = 'ISBN-10';
      validChecksum = true;
    }

    if (!format || !validChecksum || seen.has(normalized)) continue;
    seen.add(normalized);

    const start = Math.max(0, m.index - 24);
    const end = Math.min(text.length, m.index + full.length + 24);
    matches.push({
      raw: rawCandidate,
      normalized,
      format,
      validChecksum,
      contextSnippet: text.slice(start, end).replace(/\s+/g, ' ').trim(),
    });
  }
  return matches;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function plainToSanitizedHtml(body: string): string {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtmlText(p).replace(/\n/g, '<br />')}</p>`);
  return sanitizeHtml(paragraphs.join('\n') || '<p></p>');
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Splits extracted manuscript text into chapters using Markdown headings,
 * English "Chapter N" headings, or Devanagari "अध्याय N" headings.
 */
export function splitTextIntoChapters(rawText: string, fallbackTitle: string): ImportedChapterDraft[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const headingRe = /^(?:#{1,2}\s+(.+)|(?:Chapter|CHAPTER|अध्याय)\s+[^\n]{1,120})$/gm;
  const splits: Array<{ title: string; startIdx: number; contentStartIdx: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = headingRe.exec(normalized)) !== null) {
    const title = (match[1] ?? match[0]).replace(/^#+\s*/, '').trim();
    splits.push({
      title,
      startIdx: match.index,
      contentStartIdx: match.index + match[0].length,
    });
  }

  if (splits.length === 0) {
    return [
      {
        id: crypto.randomUUID(),
        title: fallbackTitle || 'Chapter 1',
        html: plainToSanitizedHtml(normalized),
        plainText: normalized,
        wordCount: countWords(normalized),
        order: 1,
      },
    ];
  }

  const chapters: ImportedChapterDraft[] = [];
  const preface = normalized.slice(0, splits[0].startIdx).trim();
  if (preface.length > 0) {
    chapters.push({
      id: crypto.randomUUID(),
      title: 'Front Matter',
      html: plainToSanitizedHtml(preface),
      plainText: preface,
      wordCount: countWords(preface),
      order: chapters.length + 1,
    });
  }

  for (let i = 0; i < splits.length; i++) {
    const cur = splits[i];
    const nextStart = i + 1 < splits.length ? splits[i + 1].startIdx : normalized.length;
    const body = normalized.slice(cur.contentStartIdx, nextStart).trim();
    chapters.push({
      id: crypto.randomUUID(),
      title: cur.title,
      html: plainToSanitizedHtml(body),
      plainText: body,
      wordCount: countWords(body),
      order: chapters.length + 1,
    });
  }

  return chapters;
}

function detectManuscriptMime(filename: string, buffer: Buffer): ManuscriptMimeType {
  const lower = filename.toLowerCase();
  const sniffed = sniffMimeType(buffer);

  if (lower.endsWith('.docx')) {
    if (sniffed !== 'application/zip') {
      throw new ManuscriptUploadError(
        'INVALID_MANUSCRIPT_FILE',
        'File signature does not match a valid Word .docx archive',
        400
      );
    }
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.pdf')) {
    if (sniffed !== 'application/pdf') {
      throw new ManuscriptUploadError(
        'INVALID_MANUSCRIPT_FILE',
        'File signature does not match a valid PDF document',
        400
      );
    }
    return 'application/pdf';
  }
  if (lower.endsWith('.txt')) {
    // Reject binary headers disguised as .txt
    if (sniffed !== null) {
      throw new ManuscriptUploadError(
        'INVALID_MANUSCRIPT_FILE',
        'Binary file cannot be uploaded as plain text',
        400
      );
    }
    return 'text/plain';
  }

  throw new ManuscriptUploadError(
    'UNSUPPORTED_FILE_TYPE',
    'Only Word (.docx) and PDF (.pdf) manuscripts are supported',
    400
  );
}

function extractReadableTextFromBuffer(mime: ManuscriptMimeType, buffer: Buffer): string {
  if (mime === 'text/plain') {
    return buffer.toString('utf8');
  }
  if (mime === 'application/pdf') {
    // Extract literal text runs inside PDF BT..ET / (...) text operators for digital PDFs
    const latin = buffer.toString('latin1');
    const chunks: string[] = [];
    const literalRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = literalRe.exec(latin)) !== null) {
      const cleaned = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      chunks.push(cleaned);
    }
    return chunks.join('\n').trim();
  }
  // For .docx archives without native unzip in memory, look for readable XML/UTF-8 text if stored uncompressed
  const utf8 = buffer.toString('utf8');
  const wTextMatches = Array.from(utf8.matchAll(/<w:t[^>]*>([^<]+)<\/w:t>/g)).map((m) => m[1]);
  if (wTextMatches.length > 0) {
    return wTextMatches.join(' ').trim();
  }
  return '';
}

export type OcrRunner = (pdfBuffer: Buffer, language: 'en' | 'hi' | 'mixed') => Promise<string | null>;

export class ManuscriptUploadStore {
  private readonly uploads = new Map<string, ManuscriptUploadRecord>();

  public async uploadManuscript(
    input: UploadManuscriptRequest,
    owner: { id: string; name: string },
    ocrRunner?: OcrRunner
  ): Promise<ManuscriptUploadRecord> {
    const parsed = UploadManuscriptRequestSchema.parse(input);
    let buffer: Buffer;
    try {
      buffer = Buffer.from(parsed.contentBase64, 'base64');
    } catch {
      throw new ManuscriptUploadError('INVALID_BASE64', 'Invalid base64 manuscript payload', 400);
    }

    if (buffer.length === 0 || buffer.length > MAX_MANUSCRIPT_BYTES) {
      throw new ManuscriptUploadError(
        'FILE_SIZE_INVALID',
        'Manuscript file must be between 1 byte and 25 MB',
        413
      );
    }

    const mimeType = detectManuscriptMime(parsed.filename, buffer);
    let text = (parsed.extractedTextOverride ?? extractReadableTextFromBuffer(mimeType, buffer)).trim();
    let ocrApplied = false;
    let status: ManuscriptUploadRecord['status'] = 'converted';

    // Scanned PDF fallback: invoke open-source OCR runner if provided; fail closed if required & unavailable
    if (mimeType === 'application/pdf' && text.length < 40) {
      if (ocrRunner) {
        const ocrText = await ocrRunner(buffer, parsed.language);
        if (ocrText && ocrText.trim().length > 0) {
          text = ocrText.trim();
          ocrApplied = true;
        } else if (parsed.requireOcrIfScanned) {
          throw new ManuscriptUploadError(
            'OCR_UNAVAILABLE',
            'Scanned PDF OCR service is currently unavailable',
            503
          );
        } else {
          status = 'needs_ocr';
        }
      } else if (parsed.requireOcrIfScanned) {
        throw new ManuscriptUploadError(
          'OCR_UNAVAILABLE',
          'Scanned PDF OCR service is currently unavailable',
          503
        );
      } else {
        status = 'needs_ocr';
      }
    }

    const derivedTitle =
      parsed.title ??
      parsed.filename.replace(/\.(docx|pdf|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
    const chapters = splitTextIntoChapters(text, derivedTitle);
    const detectedIsbns = detectIsbnsInText(text);
    const now = new Date().toISOString();

    const record: ManuscriptUploadRecord = {
      id: crypto.randomUUID(),
      ownerId: owner.id,
      bookId: parsed.bookId ?? null,
      title: derivedTitle,
      originalFilename: parsed.filename,
      mimeType,
      sizeBytes: buffer.length,
      language: parsed.language,
      status,
      ocrApplied,
      chapters,
      detectedIsbns,
      hasAlreadyPublishedFlag: detectedIsbns.length > 0,
      declaration: null,
      similarityCheck: {
        status: 'not_run',
        overallScorePct: null,
        wordCount: chapters.reduce((acc, c) => acc + c.wordCount, 0),
        checkedAt: null,
      },
      createdAt: now,
      updatedAt: now,
    };

    this.uploads.set(record.id, record);

    await logAuditEvent({
      userId: owner.id,
      action: 'manuscript_uploaded',
      resourceType: 'manuscript_upload',
      resourceId: record.id,
      details: {
        filename: record.originalFilename,
        mimeType: record.mimeType,
        chapterCount: record.chapters.length,
        hasAlreadyPublishedFlag: record.hasAlreadyPublishedFlag,
        ocrApplied: record.ocrApplied,
      },
    });

    return record;
  }

  public listForActor(actor: { id: string; role: string }): ManuscriptUploadRecord[] {
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    return Array.from(this.uploads.values())
      .filter((u) => isStaff || u.ownerId === actor.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  public listForOwner(ownerId: string): ManuscriptUploadRecord[] {
    return this.listForActor({ id: ownerId, role: 'author' });
  }

  public getForActor(
    id: string,
    actor: { id: string; role: string }
  ): ManuscriptUploadRecord | null {
    const rec = this.uploads.get(id);
    if (!rec) return null;
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isStaff && rec.ownerId !== actor.id) return null;
    return rec;
  }

  public async requestReview(
    id: string,
    input: RequestManuscriptReviewInput,
    actor: { id: string; name: string; role: string; ipAddress?: string | null }
  ): Promise<ManuscriptUploadRecord> {
    const existing = this.uploads.get(id);
    if (!existing || existing.ownerId !== actor.id) {
      throw new ManuscriptUploadError('NOT_FOUND', 'Manuscript upload not found', 404);
    }

    const parsed = RequestManuscriptReviewSchema.safeParse(input);
    if (!parsed.success) {
      throw new ManuscriptUploadError(
        'DECLARATION_REQUIRED',
        'Original, unpublished work declaration must be accepted before requesting review',
        400
      );
    }

    if (existing.chapters.length === 0) {
      throw new ManuscriptUploadError(
        'EMPTY_MANUSCRIPT',
        'Manuscript has no readable chapters; complete OCR or upload readable text first',
        400
      );
    }

    const fullText = existing.chapters.map((c) => `${c.title}\n${c.plainText}`).join('\n\n');
    const detectedIsbns = detectIsbnsInText(fullText);
    const checks = AutomatedChecksEngine.runChecks(fullText, 'book');
    const now = new Date().toISOString();

    const updated: ManuscriptUploadRecord = {
      ...existing,
      title: parsed.data.title ?? existing.title,
      status: 'submitted_for_review',
      detectedIsbns,
      hasAlreadyPublishedFlag: detectedIsbns.length > 0,
      declaration: {
        declaredBy: actor.id,
        declaredByName: actor.name,
        declarationVersion: ORIGINAL_WORK_DECLARATION_VERSION,
        declarationText: ORIGINAL_WORK_DECLARATION_TEXT,
        acceptedAt: now,
        ipAddress: actor.ipAddress ?? null,
      },
      similarityCheck: {
        status: 'completed',
        overallScorePct: checks.similarityPercent,
        wordCount: checks.wordCount,
        checkedAt: now,
      },
      updatedAt: now,
    };

    this.uploads.set(id, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'manuscript_review_requested',
      resourceType: 'manuscript_upload',
      resourceId: id,
      details: {
        declarationVersion: ORIGINAL_WORK_DECLARATION_VERSION,
        hasAlreadyPublishedFlag: updated.hasAlreadyPublishedFlag,
        detectedIsbnCount: detectedIsbns.length,
        similarityScorePct: updated.similarityCheck.overallScorePct,
      },
    });

    return updated;
  }

  public clear(): void {
    this.uploads.clear();
  }
}

const g_manuscripts = globalThis as unknown as {
  __waimsManuscriptUploadStore?: ManuscriptUploadStore;
};
export const defaultManuscriptUploadStore: ManuscriptUploadStore =
  (g_manuscripts.__waimsManuscriptUploadStore ??= new ManuscriptUploadStore());
