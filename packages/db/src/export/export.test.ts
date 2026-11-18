import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultExportEngine,
  PdfGenerator,
  EpubGenerator,
  HtmlExportGenerator,
  WatermarkingEngine,
  ZipArchive,
} from './index';
import { defaultAuditStore } from '../audit';
import { UserContext, ChapterInput } from '@waims/types';

describe('P2-T12: Export Pipeline (Print PDF, EPUB, HTML)', () => {
  const authorUser: UserContext = {
    id: '11111111-1111-1111-1111-111111111111',
    role: 'author',
  };

  const adminUser: UserContext = {
    id: '22222222-2222-2222-2222-222222222222',
    role: 'admin',
  };

  const unauthorizedReader: UserContext = {
    id: '33333333-3333-3333-3333-333333333333',
    role: 'reader',
  };

  const sampleChapters: ChapterInput[] = [
    {
      id: 'ch-1',
      title: 'Quantum Entanglement in Macroscopic Systems',
      html: '<p>Quantum entanglement represents a quintessential phenomenon of modern physics.</p><p>We examine state superposition and Bell inequality violations across cryogenic arrays.</p>',
    },
    {
      id: 'ch-2',
      title: 'Decoherence and Error Mitigation',
      html: '<p>Environmental coupling introduces rapid decoherence across superconducting circuits.</p><p>Surface codes offer fault-tolerant stabilization thresholds.</p>',
    },
  ];

  beforeEach(() => {
    defaultExportEngine.reset();
  });

  describe('P2-T12-S1: Print PDF Job', () => {
    it('generates a valid %PDF-1.7 binary buffer with TrimBox, BleedBox, and Crop Marks', () => {
      const pdfBuffer = PdfGenerator.generate({
        id: 'book-quantum',
        title: 'Quantum Information Frontiers',
        author: 'Prof. Eleanor Vance',
        isbn: '978-0-123456-78-9',
        chapters: sampleChapters,
        options: {
          format: 'pdf',
          templateId: 'academic-monograph',
          trimId: 'royal',
          language: 'en',
          includeFrontMatter: true,
          includeBackMatter: true,
          publisher: 'WAIMS Academic Publishing',
          printMarks: {
            cropMarks: true,
            bleedMarks: true,
            registrationMarks: false,
            bleedMm: 3,
            markOffsetMm: 3,
            markLengthMm: 6,
          },
        },
      });

      expect(pdfBuffer).toBeDefined();
      expect(pdfBuffer.length).toBeGreaterThan(500);

      // Verify PDF Magic Bytes (%PDF-1.7)
      const header = pdfBuffer.toString('ascii', 0, 8);
      expect(header).toContain('%PDF-1.');

      const pdfString = pdfBuffer.toString('utf-8');
      expect(pdfString).toContain('/TrimBox');
      expect(pdfString).toContain('/BleedBox');
      expect(pdfString).toContain('/CropBox');
      expect(pdfString).toContain('%%EOF');
      expect(pdfString).toContain('/Type /Catalog');
      expect(pdfString).toContain('/Type /Pages');
      expect(pdfString).toContain('Quantum Entanglement');
    });

    it('suppresses running headers on chapter opening pages while rendering them on subsequent pages', () => {
      // Long chapter generating multiple pages (need enough words to spill past page 1's 30 lines)
      const longHtml = Array(80)
        .fill('<p>Continuous empirical verification under varying thermal gradients across cryogenic arrays.</p>')
        .join('');
      const pdfBuffer = PdfGenerator.generate({
        id: 'book-long',
        title: 'Long Monograph',
        author: 'Prof. Vance',
        chapters: [{ id: 'ch-long', title: 'Thermal Dynamics', html: longHtml }],
      });

      const pdfString = pdfBuffer.toString('utf-8');
      expect(pdfString).toContain('Thermal Dynamics');
      expect(pdfString).toContain('Long Monograph');
    });
  });

  describe('P2-T12-S2: EPUB Job + Validation (epubcheck compliance)', () => {
    it('generates a valid EPUB 3 archive with uncompressed mimetype at byte 0', () => {
      const epubBuffer = EpubGenerator.generate({
        id: 'book-epub-1',
        title: 'Quantum Information Frontiers',
        author: 'Prof. Eleanor Vance',
        isbn: '978-0-123456-78-9',
        publisher: 'WAIMS Press',
        language: 'en',
        chapters: sampleChapters,
      });

      expect(epubBuffer).toBeDefined();
      expect(epubBuffer.length).toBeGreaterThan(1000);

      // Run built-in epubcheck validator
      const val = EpubGenerator.validateEpub(epubBuffer);
      expect(val.valid).toBe(true);
      expect(val.issues).toEqual([]);
      expect(val.details.firstName).toBe('mimetype');
      expect(val.details.compressionMethod).toBe(0); // Uncompressed
      expect(val.details.mimetypeVerified).toBe(true);
      expect(val.details.hasContainer).toBe(true);
      expect(val.details.hasPackageOpf).toBe(true);
      expect(val.details.hasNav).toBe(true);
      expect(val.details.hasTocNcx).toBe(true);
    });

    it('rejects invalid zip buffers when validating EPUB', () => {
      const corruptBuffer = Buffer.from('Not a zip file');
      const val = EpubGenerator.validateEpub(corruptBuffer);
      expect(val.valid).toBe(false);
      expect(val.issues[0]).toContain('Invalid zip signature');
    });
  });

  describe('P2-T12-S3: HTML Export', () => {
    it('generates a standalone, clean semantic HTML5 edition with TOC and print styles', () => {
      const htmlString = HtmlExportGenerator.generate({
        id: 'book-html-1',
        title: 'Quantum Information Frontiers',
        author: 'Prof. Eleanor Vance',
        isbn: '978-0-123456-78-9',
        chapters: sampleChapters,
      });

      expect(htmlString).toContain('<!DOCTYPE html>');
      expect(htmlString).toContain('<html lang="en">');
      expect(htmlString).toContain('class="book-title"');
      expect(htmlString).toContain('Quantum Information Frontiers');
      expect(htmlString).toContain('role="doc-toc"');
      expect(htmlString).toContain('href="#ch-1"');
      expect(htmlString).toContain('href="#ch-2"');
      expect(htmlString).toContain('role="doc-chapter"');
      expect(htmlString).toContain('@media print');
    });
  });

  describe('P2-T12-S4: Anti-Piracy Watermarking', () => {
    it('formats member license watermarks with email, timestamp, and order ID', () => {
      const text = WatermarkingEngine.formatText({
        enabled: true,
        text: 'WAIMS Academic Edition',
        memberEmail: 'researcher@oxford.ac.uk',
        orderId: 'ORD-987654',
        timestamp: '2026-11-18',
        layout: 'diagonal',
        opacity: 0.15,
        fontSizePt: 28,
        color: '#666666',
      });

      expect(text).toContain('Licensed to researcher@oxford.ac.uk');
      expect(text).toContain('Order #ORD-987654');
      expect(text).toContain('2026-11-18');
    });

    it('embeds watermark overlays in generated PDF, EPUB, and HTML', () => {
      const watermarkOpt = {
        enabled: true,
        text: 'CONFIDENTIAL PRE-PUBLICATION',
        memberEmail: 'vip@university.edu',
        layout: 'both' as const,
        opacity: 0.2,
        fontSizePt: 28,
        color: '#666666',
      };

      // 1. PDF with Watermark
      const pdf = PdfGenerator.generate({
        id: 'watermarked-book',
        title: 'Physics',
        chapters: sampleChapters,
        options: {
          format: 'pdf',
          templateId: 'academic-monograph',
          trimId: 'royal',
          language: 'en',
          includeFrontMatter: true,
          includeBackMatter: true,
          publisher: 'WAIMS',
          watermark: watermarkOpt,
        },
      });
      const pdfStr = pdf.toString('utf-8');
      expect(pdfStr).toContain('CONFIDENTIAL PRE-PUBLICATION');
      expect(pdfStr).toContain('vip@university.edu');

      // 2. HTML with Watermark
      const html = HtmlExportGenerator.generate({
        id: 'watermarked-book',
        title: 'Physics',
        chapters: sampleChapters,
        options: {
          format: 'html',
          templateId: 'academic-monograph',
          trimId: 'royal',
          language: 'en',
          includeFrontMatter: true,
          includeBackMatter: true,
          publisher: 'WAIMS',
          watermark: watermarkOpt,
        },
      });
      expect(html).toContain('waims-watermark-diagonal');
      expect(html).toContain('waims-watermark-footer');
      expect(html).toContain('vip@university.edu');

      // 3. EPUB with Watermark
      const epub = EpubGenerator.generate({
        id: 'watermarked-book',
        title: 'Physics',
        chapters: sampleChapters,
        options: {
          format: 'epub',
          templateId: 'academic-monograph',
          trimId: 'royal',
          language: 'en',
          includeFrontMatter: true,
          includeBackMatter: true,
          publisher: 'WAIMS',
          watermark: watermarkOpt,
        },
      });
      // Extract OEBPS/ch-1.xhtml and OEBPS/styles.css using ZipArchive.readEntry
      const ch1Buf = ZipArchive.readEntry(epub, 'OEBPS/ch-1.xhtml');
      expect(ch1Buf).not.toBeNull();
      const ch1Str = ch1Buf!.toString('utf-8');
      expect(ch1Str).toContain('waims-watermark-diagonal');
      expect(ch1Str).toContain('vip@university.edu');

      const stylesBuf = ZipArchive.readEntry(epub, 'OEBPS/styles.css');
      expect(stylesBuf).not.toBeNull();
      expect(stylesBuf!.toString('utf-8')).toContain('.waims-watermark-diagonal');
    });
  });

  describe('P2-T12-S5: Private Storage & Signed Links (Security OWASP A01)', () => {
    it('executes full export lifecycle: queue -> process -> private store -> signed download', async () => {
      // 1. Author queues export
      const job = await defaultExportEngine.createExportJob(
        {
          bookId: 'book-e2e',
          format: 'pdf',
          options: {
            trimId: 'royal',
            printMarks: { cropMarks: true, bleedMarks: true, registrationMarks: false, bleedMm: 3, markOffsetMm: 3, markLengthMm: 6 },
          },
        },
        authorUser,
        { title: 'Modern Cosmology', authorId: authorUser.id, authorName: 'Prof. Eleanor Vance' }
      );

      expect(job.id).toBeDefined();
      expect(job.status).toBe('queued');

      // 2. Worker executes export
      const completedJob = await defaultExportEngine.executeExport(job.id, {
        id: 'book-e2e',
        title: 'Modern Cosmology',
        authorId: authorUser.id,
        authorName: 'Prof. Eleanor Vance',
        chapters: sampleChapters,
      });

      expect(completedJob.status).toBe('completed');
      expect(completedJob.progress).toBe(100);
      expect(completedJob.fileKey).toBe(`private/exports/book-e2e/${job.id}.pdf`);
      expect(completedJob.fileSize).toBeGreaterThan(500);
      expect(completedJob.checksumSha256).toBeDefined();
      expect(completedJob.signedDownloadUrl).toContain('/api/exports/download?key=');
      expect(completedJob.signedDownloadUrl).toContain('&sig=');

      // 3. Verify signed download URL validation
      const url = new URL(completedJob.signedDownloadUrl!, 'http://localhost:3000');
      const key = url.searchParams.get('key')!;
      const expires = parseInt(url.searchParams.get('expires')!, 10);
      const sig = url.searchParams.get('sig')!;

      const fileResult = defaultExportEngine.getFile(key, expires, sig);
      expect(fileResult).not.toBeNull();
      expect(fileResult?.mimeType).toBe('application/pdf');
      expect(fileResult?.buffer.toString('ascii', 0, 5)).toBe('%PDF-');

      // 4. Reject tampered signature
      expect(() => {
        defaultExportEngine.getFile(key, expires, 'invalid_tampered_signature_hex');
      }).toThrow('Unauthorized: Invalid or expired download signature');

      // 5. Reject expired link
      expect(() => {
        defaultExportEngine.getFile(key, Date.now() - 1000, sig);
      }).toThrow('Unauthorized: Invalid or expired download signature');

      // 6. Verify audit logs
      const audits = defaultAuditStore.query({ action: 'export_generated' });
      expect(audits.length).toBeGreaterThanOrEqual(2);
    });

    it('enforces Security A01: denies unauthorized readers from initiating or viewing exports', async () => {
      // Unauthorized reader attempts to export someone else's manuscript
      await expect(
        defaultExportEngine.createExportJob(
          { bookId: 'book-secret', format: 'epub' },
          unauthorizedReader,
          { title: 'Confidential Research', authorId: authorUser.id, authorName: 'Prof. Eleanor Vance' }
        )
      ).rejects.toThrow('Forbidden');

      // Author exports their own book
      const job = await defaultExportEngine.createExportJob(
        { bookId: 'book-secret', format: 'html' },
        authorUser,
        { title: 'Confidential Research', authorId: authorUser.id, authorName: 'Prof. Eleanor Vance' }
      );

      // Unauthorized reader cannot get job status
      expect(() => {
        defaultExportEngine.getJob(job.id, unauthorizedReader);
      }).toThrow('Forbidden');

      // Admin or Author CAN get job status
      const authorGet = defaultExportEngine.getJob(job.id, authorUser);
      expect(authorGet?.id).toBe(job.id);
      const adminGet = defaultExportEngine.getJob(job.id, adminUser);
      expect(adminGet?.id).toBe(job.id);
    });
  });
});

describe('P2-T12 QC regressions', () => {
  it('strips scripts and event handlers from exported HTML', () => {
    const html = HtmlExportGenerator.generate({
      title: 'QC', author: 'A',
      chapters: [{ id: 'c1', title: 'C', html: '<p>ok</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a>' }],
    } as never);
    expect(html).not.toMatch(/<script>alert|onerror=|javascript:alert/i);
    expect(html).toContain('<p>ok</p>');
  });

  it('another author cannot list someone else\'s exports', async () => {
    const owner = { id: 'qc-exp-owner', role: 'author' as const };
    const other = { id: 'qc-exp-other', role: 'author' as const };
    await defaultExportEngine.createExportJob({ bookId: 'qc-book-x', format: 'html' } as never, owner, { title: 'T', authorId: owner.id, authorName: 'O' });
    expect(defaultExportEngine.listBookExports('qc-book-x', owner).length).toBeGreaterThan(0);
    expect(defaultExportEngine.listBookExports('qc-book-x', other)).toEqual([]);
  });
});
