import crypto from 'node:crypto';
import {
  type ExportJob,
  type ExportOptions,
  type CreateExportRequest,
  type ChapterInput,
  type UserContext,
  can,
} from '@waims/types';
import { PdfGenerator } from './pdf';
import { EpubGenerator } from './epub';
import { HtmlExportGenerator } from './html';
import { logAuditEvent } from '../audit';

// QC: a known fallback secret would let anyone forge download links, so production requires the env var.
// Resolved lazily at first use (not at import), so `next build` can load this module without runtime secrets.
let cachedSecret: string | null = null;
function signingSecret(): string {
  if (cachedSecret) return cachedSecret;
  const v = process.env.STORAGE_SIGNING_SECRET;
  if (v && v.length >= 32) return (cachedSecret = v);
  if (process.env.NODE_ENV === 'production') throw new Error('STORAGE_SIGNING_SECRET (32+ chars) is required in production');
  return (cachedSecret = crypto.randomBytes(32).toString('hex')); // per-process secret for local dev/tests
}

export interface BookExportSource {
  id: string;
  title: string;
  authorId: string;
  authorName: string;
  isbn?: string;
  publisher?: string;
  language?: string;
  chapters: ChapterInput[];
}

export class ExportEngine {
  private jobs = new Map<string, ExportJob>();
  private fileStorage = new Map<string, Buffer>(); // fileKey -> Buffer (private storage)

  /**
   * Enqueues an export job for a publication (Security OWASP A01).
   */
  public async createExportJob(
    req: CreateExportRequest,
    user: UserContext,
    bookMeta: { title: string; authorId: string; authorName: string }
  ): Promise<ExportJob> {
    // Security A01: Only author, editor, or admin may generate exports of draft/private manuscripts
    const isOwner = user.id === bookMeta.authorId;
    const hasPermission = isOwner || can(user, 'publication.edit.any');

    if (!hasPermission) {
      throw new Error('Forbidden: Unauthorized to export this publication');
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const options: ExportOptions = {
      format: req.format,
      templateId: req.options?.templateId || 'academic-monograph',
      trimId: req.options?.trimId || 'royal',
      language: req.options?.language || 'en',
      includeFrontMatter: req.options?.includeFrontMatter ?? true,
      includeBackMatter: req.options?.includeBackMatter ?? true,
      customSettings: req.options?.customSettings,
      watermark: req.options?.watermark,
      printMarks: req.options?.printMarks,
      isbn: req.options?.isbn,
      publisher: req.options?.publisher || 'WAIMS Academic Publishing',
      publicationDate: req.options?.publicationDate,
    };

    const job: ExportJob = {
      id,
      bookId: req.bookId,
      bookTitle: bookMeta.title,
      authorId: bookMeta.authorId,
      authorName: bookMeta.authorName,
      format: req.format,
      status: 'queued',
      progress: 0,
      options,
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(id, job);

    await logAuditEvent({
      userId: user.id,
      action: 'export_generated',
      resourceType: 'export_job',
      resourceId: id,
      details: {
        event: 'export_created',
        bookId: req.bookId,
        format: req.format,
        watermarked: Boolean(options.watermark?.enabled),
      },
    });

    return job;
  }

  /**
   * Executes the export generation synchronously or asynchronously.
   */
  public async executeExport(jobId: string, bookSource: BookExportSource): Promise<ExportJob> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Export job ${jobId} not found`);
    }

    try {
      job.status = 'processing';
      job.progress = 25;
      job.updatedAt = new Date().toISOString();

      let artifactBuffer: Buffer;
      let mimeType: string;
      let ext: string;

      if (job.format === 'pdf') {
        job.progress = 50;
        artifactBuffer = PdfGenerator.generate({
          id: bookSource.id,
          title: bookSource.title,
          author: bookSource.authorName,
          isbn: bookSource.isbn,
          publisher: bookSource.publisher,
          chapters: bookSource.chapters,
          options: job.options,
        });
        mimeType = 'application/pdf';
        ext = 'pdf';
      } else if (job.format === 'epub') {
        job.progress = 50;
        artifactBuffer = EpubGenerator.generate({
          id: bookSource.id,
          title: bookSource.title,
          author: bookSource.authorName,
          isbn: bookSource.isbn,
          publisher: bookSource.publisher,
          language: bookSource.language,
          chapters: bookSource.chapters,
          options: job.options,
        });
        mimeType = 'application/epub+zip';
        ext = 'epub';
      } else {
        job.progress = 50;
        const htmlStr = HtmlExportGenerator.generate({
          id: bookSource.id,
          title: bookSource.title,
          author: bookSource.authorName,
          isbn: bookSource.isbn,
          publisher: bookSource.publisher,
          language: bookSource.language,
          chapters: bookSource.chapters,
          options: job.options,
        });
        artifactBuffer = Buffer.from(htmlStr, 'utf-8');
        mimeType = 'text/html';
        ext = 'html';
      }

      job.progress = 80;

      // Private storage key
      const fileKey = `private/exports/${bookSource.id}/${job.id}.${ext}`;
      this.fileStorage.set(fileKey, artifactBuffer);

      const checksumSha256 = crypto.createHash('sha256').update(artifactBuffer).digest('hex');
      const now = new Date().toISOString();

      job.status = 'completed';
      job.progress = 100;
      job.fileKey = fileKey;
      job.fileName = `${sanitizeFileName(bookSource.title)}.${ext}`;
      job.fileSize = artifactBuffer.length;
      job.mimeType = mimeType;
      job.checksumSha256 = checksumSha256;
      job.completedAt = now;
      job.updatedAt = now;

      // Generate signed download link (15 mins valid)
      job.signedDownloadUrl = this.generateSignedUrl(fileKey);

      await logAuditEvent({
        userId: job.authorId,
        action: 'export_generated',
        resourceType: 'export_job',
        resourceId: job.id,
        details: {
          event: 'export_completed',
          fileKey,
          fileSize: artifactBuffer.length,
          format: job.format,
          checksum: checksumSha256,
        },
      });

      return job;
    } catch (err: unknown) {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : 'Export failed';
      job.updatedAt = new Date().toISOString();
      return job;
    }
  }

  /**
   * Generates an HMAC-SHA256 signed download URL for private files (OWASP A01).
   */
  public generateSignedUrl(fileKey: string, expiresInMs: number = 15 * 60 * 1000): string {
    const expiresAt = Date.now() + expiresInMs;
    const payload = `${fileKey}:${expiresAt}`;
    const sig = crypto.createHmac('sha256', signingSecret()).update(payload).digest('hex');

    return `/api/exports/download?key=${encodeURIComponent(fileKey)}&expires=${expiresAt}&sig=${sig}`;
  }

  /**
   * Verifies the signature of a signed download link.
   */
  public verifySignature(fileKey: string, expires: number, sig: string): boolean {
    if (Date.now() > expires) {
      return false; // Expired
    }

    const payload = `${fileKey}:${expires}`;
    const expectedSig = crypto.createHmac('sha256', signingSecret()).update(payload).digest('hex');

    try {
      return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'));
    } catch {
      return false;
    }
  }

  /**
   * Retrieves the raw file buffer from private storage with signature verification.
   */
  public getFile(fileKey: string, expires: number, sig: string): { buffer: Buffer; mimeType: string } | null {
    if (!this.verifySignature(fileKey, expires, sig)) {
      throw new Error('Unauthorized: Invalid or expired download signature');
    }

    const buffer = this.fileStorage.get(fileKey);
    if (!buffer) return null;

    let mimeType = 'application/octet-stream';
    if (fileKey.endsWith('.pdf')) mimeType = 'application/pdf';
    else if (fileKey.endsWith('.epub')) mimeType = 'application/epub+zip';
    else if (fileKey.endsWith('.html')) mimeType = 'text/html';

    return { buffer, mimeType };
  }

  /**
   * Gets job by ID, verifying user permissions.
   */
  public getJob(jobId: string, user: UserContext): ExportJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;

    const isOwner = user.id === job.authorId;
    const hasPermission = isOwner || can(user, 'publication.edit.any');
    if (!hasPermission) {
      throw new Error('Forbidden: Unauthorized to access this export job');
    }

    if (job.status === 'completed' && job.fileKey) {
      job.signedDownloadUrl = this.generateSignedUrl(job.fileKey);
    }

    return job;
  }

  /**
   * Lists all export jobs for a given publication.
   */
  public listBookExports(bookId: string, user: UserContext): ExportJob[] {
    const results: ExportJob[] = [];
    for (const job of this.jobs.values()) {
      if (job.bookId === bookId) {
        const isOwner = user.id === job.authorId;
        const hasPermission = isOwner || can(user, 'publication.edit.any');
        if (hasPermission) {
          if (job.status === 'completed' && job.fileKey) {
            job.signedDownloadUrl = this.generateSignedUrl(job.fileKey);
          }
          results.push(job);
        }
      }
    }
    return results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public reset(): void {
    this.jobs.clear();
    this.fileStorage.clear();
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
}

export const defaultExportEngine = new ExportEngine();
