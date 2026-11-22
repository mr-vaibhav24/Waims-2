import crypto from 'node:crypto';
import {
  ExportOptionsSchema,
  GeneratePrintPdfRequestSchema,
  PrintPreflightRequestSchema,
  type DigitalDownloadFormat,
  type GeneratePrintPdfRequest,
  type PreflightCheckItem,
  type PrintPreflightReport,
  type PrintPreflightRequest,
  type ReaderDownloadOption,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { EpubGenerator } from '../export/epub';
import { PdfGenerator } from '../export/pdf';
import { WatermarkingEngine } from '../export/watermark';

const MM_TO_PT = 72 / 25.4;

export class DownloadsPrintError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'DownloadsPrintError';
    this.code = code;
    this.status = status;
  }
}

export interface BookDownloadCatalogEntry {
  bookId: string;
  slug?: string | null;
  ownerId: string;
  title: string;
  authorName: string;
  isbn: string | null;
  isPaid: boolean;
  allowDownload: boolean;
  buyerOrdersByUserId: Record<string, string>; // userId -> orderId
  memberUserIds: string[];
  chapters: Array<{ id: string; title: string; html: string; order: number }>;
  updatedAt: string;
}

function getSigningSecret(): string {
  const secret = process.env.STORAGE_SIGNING_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new DownloadsPrintError(
      'SIGNING_SECRET_MISSING',
      'STORAGE_SIGNING_SECRET must be configured in production',
      500
    );
  }
  return 'dev-local-download-signing-secret-32c';
}

export function signDownloadToken(payload: {
  bookId: string;
  userId: string;
  format: DigitalDownloadFormat;
  expiresAtMs: number;
}): string {
  const data = `${payload.bookId}:${payload.userId}:${payload.format}:${payload.expiresAtMs}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(data).digest('hex');
  return `${payload.expiresAtMs}.${sig}`;
}

export function verifyDownloadToken(
  token: string,
  expected: { bookId: string; userId: string; format: DigitalDownloadFormat },
  nowMs = Date.now()
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const expiresAtMs = Number(parts[0]);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs < nowMs) return false;
  const expectedToken = signDownloadToken({ ...expected, expiresAtMs });
  const a = Buffer.from(token);
  const b = Buffer.from(expectedToken);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Runs print-ready preflight validation for PDF/X-4 (or PDF/X-1a) offset & POD printers.
 */
export function runPrintPreflight(rawInput: PrintPreflightRequest): PrintPreflightReport {
  const input = PrintPreflightRequestSchema.parse(rawInput);
  const checks: PreflightCheckItem[] = [];

  // 1. Bleed check (books require >= 3mm bleed; articles optional 0mm)
  const isBook = input.workFormat === 'book_interior' || input.workFormat === 'book_cover_wrap';
  const bleedOk = !isBook || input.bleedMm >= 3;
  checks.push({
    id: 'bleed',
    label: 'Bleed Coverage',
    passed: bleedOk,
    severity: 'error',
    detail: bleedOk
      ? `${input.bleedMm} mm bleed configured for ${input.workFormat}`
      : `${input.bleedMm} mm bleed is below the 3 mm minimum required for books`,
    fixHint: bleedOk ? undefined : 'Set bleed to 3 mm on all four sides before exporting print PDF.',
  });

  // 2. Font embedding
  checks.push({
    id: 'fonts',
    label: 'Embedded Fonts',
    passed: input.fontsEmbedded,
    severity: 'error',
    detail: input.fontsEmbedded ? 'All fonts embedded' : 'Unembedded fonts detected',
    fixHint: input.fontsEmbedded ? undefined : 'Re-export with full font subset embedding enabled.',
  });

  // 3. Residual RGB check
  const rgbImages = input.images.filter((img) => img.colorSpace === 'RGB');
  const noRgb = !input.hasRgbElements && rgbImages.length === 0;
  checks.push({
    id: 'cmyk_colorspace',
    label: `CMYK Colour Space (${input.iccProfile})`,
    passed: noRgb,
    severity: 'error',
    detail: noRgb
      ? `All elements converted to CMYK (${input.iccProfile})`
      : rgbImages.length > 0 && input.hasRgbElements
        ? `${rgbImages.length} RGB image(s) and RGB vector elements detected`
        : rgbImages.length > 0
          ? `${rgbImages.length} RGB image(s) remain in RGB colour space`
          : 'RGB vector elements or text detected',
    fixHint: noRgb
      ? undefined
      : `Convert document through Ghostscript CMYK pipeline using ${input.iccProfile} ICC profile.`,
  });

  // 4. Total ink limit (<= 300% for FOGRA39 / offset print)
  const inkOk = input.maxInkCoveragePct <= 300;
  checks.push({
    id: 'ink_limit',
    label: 'Total Ink Coverage (<= 300%)',
    passed: inkOk,
    severity: 'error',
    detail: `Peak ink coverage ${input.maxInkCoveragePct}% (limit 300%)`,
    fixHint: inkOk ? undefined : 'Apply rich-black and ICC ink-limiting profile (FOGRA39 max 300%).',
  });

  // 5. Image DPI >= 300 at print size
  const lowDpiImages: string[] = [];
  for (const img of input.images) {
    const dpiX = img.widthPx / (img.targetWidthMm / 25.4);
    const dpiY = img.heightPx / (img.targetHeightMm / 25.4);
    const eff = Math.floor(Math.min(dpiX, dpiY));
    if (eff < 300) {
      lowDpiImages.push(`${img.name} (${eff} DPI)`);
    }
  }
  const dpiOk = lowDpiImages.length === 0;
  checks.push({
    id: 'image_dpi',
    label: 'Image Resolution (>= 300 DPI)',
    passed: dpiOk,
    severity: 'error',
    detail: dpiOk
      ? `${input.images.length} image(s) verified >= 300 DPI`
      : `Low-resolution images: ${lowDpiImages.join(', ')}`,
    fixHint: dpiOk ? undefined : 'Replace flagged images with >= 300 DPI print assets in Cover Studio or editor.',
  });

  // 6. Spine width consistency (for cover wraps)
  if (
    input.workFormat === 'book_cover_wrap' &&
    input.expectedSpineWidthMm !== undefined &&
    input.actualSpineWidthMm !== undefined
  ) {
    const diff = Math.abs(input.expectedSpineWidthMm - input.actualSpineWidthMm);
    const spineOk = diff <= 0.5;
    checks.push({
      id: 'spine_width',
      label: 'Spine Width Match',
      passed: spineOk,
      severity: 'error',
      detail: spineOk
        ? `Spine ${input.actualSpineWidthMm} mm matches page count (${input.expectedSpineWidthMm} mm)`
        : `Spine mismatch: cover is ${input.actualSpineWidthMm} mm vs expected ${input.expectedSpineWidthMm} mm`,
      fixHint: spineOk ? undefined : 'Regenerate cover wrap with the latest interior page count.',
    });
  }

  const errorsCount = checks.filter((c) => !c.passed && c.severity === 'error').length;
  const warningsCount = checks.filter((c) => !c.passed && c.severity === 'warning').length;

  return {
    passed: errorsCount === 0,
    standard: input.standard,
    iccProfile: input.iccProfile,
    errorsCount,
    warningsCount,
    checks,
    checkedAt: new Date().toISOString(),
  };
}

function escapePdf(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ').replace(/[()\\]/g, '');
}

/**
 * Generates a print-ready %PDF-1.7 with TrimBox, BleedBox (3mm), crop/trim marks,
 * registration crosshairs, CMYK colour bars, and an external slug line.
 */
export function buildPrintReadyPdfBuffer(
  req: ReturnType<typeof GeneratePrintPdfRequestSchema.parse>,
  title: string
): { pdfBuffer: Buffer; geometry: { mediaWidthMm: number; mediaHeightMm: number; trimWidthMm: number; trimHeightMm: number; bleedMm: number; slugLine: string } } {
  const trimWidthMm =
    req.workFormat === 'article_a4'
      ? 210
      : req.workFormat === 'article_letter'
        ? 215.9
        : req.trimWidthMm;
  const trimHeightMm =
    req.workFormat === 'article_a4'
      ? 297
      : req.workFormat === 'article_letter'
        ? 279.4
        : req.trimHeightMm;
  const bleedMm = req.bleedMm;
  const slugMarginMm = 12;

  const mediaWidthMm = Number((trimWidthMm + slugMarginMm * 2).toFixed(2));
  const mediaHeightMm = Number((trimHeightMm + slugMarginMm * 2).toFixed(2));

  const wPt = Math.round(mediaWidthMm * MM_TO_PT);
  const hPt = Math.round(mediaHeightMm * MM_TO_PT);
  const slugPt = Math.round(slugMarginMm * MM_TO_PT);
  const bleedPt = Math.round(bleedMm * MM_TO_PT);
  const trimW = Math.round(trimWidthMm * MM_TO_PT);
  const trimH = Math.round(trimHeightMm * MM_TO_PT);

  const trimBox = [slugPt, slugPt, slugPt + trimW, slugPt + trimH];
  const bleedBox = [
    slugPt - bleedPt,
    slugPt - bleedPt,
    slugPt + trimW + bleedPt,
    slugPt + trimH + bleedPt,
  ];

  const ops: string[] = [];
  if (req.includeCropMarks) {
    // 4-corner trim marks in registration black (CMYK 1 1 1 1 K)
    ops.push('0.25 w 1 1 1 1 K');
    const m = 12;
    const g = bleedPt + 3;
    ops.push(`${trimBox[0] - g - m} ${trimBox[1]} m ${trimBox[0] - g} ${trimBox[1]} l S`);
    ops.push(`${trimBox[0]} ${trimBox[1] - g - m} m ${trimBox[0]} ${trimBox[1] - g} l S`);
    ops.push(`${trimBox[2] + g} ${trimBox[1]} m ${trimBox[2] + g + m} ${trimBox[1]} l S`);
    ops.push(`${trimBox[2]} ${trimBox[1] - g - m} m ${trimBox[2]} ${trimBox[1] - g} l S`);
    ops.push(`${trimBox[0] - g - m} ${trimBox[3]} m ${trimBox[0] - g} ${trimBox[3]} l S`);
    ops.push(`${trimBox[0]} ${trimBox[3] + g} m ${trimBox[0]} ${trimBox[3] + g + m} l S`);
    ops.push(`${trimBox[2] + g} ${trimBox[3]} m ${trimBox[2] + g + m} ${trimBox[3]} l S`);
    ops.push(`${trimBox[2]} ${trimBox[3] + g} m ${trimBox[2]} ${trimBox[3] + g + m} l S`);
  }

  if (req.includeRegistrationMarks) {
    const cx = Math.round(wPt / 2);
    const cyBottom = Math.max(8, Math.round(slugPt / 2));
    ops.push(`0.25 w 1 1 1 1 K ${cx - 5} ${cyBottom} m ${cx + 5} ${cyBottom} l S`);
    ops.push(`${cx} ${cyBottom - 5} m ${cx} ${cyBottom + 5} l S`);
  }

  if (req.includeColorBars) {
    const swatches: Array<[number, number, number, number]> = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    let x = trimBox[0] + 10;
    const y = trimBox[3] + bleedPt + 4;
    for (const [c, mVal, yVal, k] of swatches) {
      ops.push(`${c} ${mVal} ${yVal} ${k} k ${x} ${y} 14 8 re f`);
      x += 16;
    }
  }

  const slugLine = `${escapePdf(title)} | ${req.isbn ? `ISBN ${escapePdf(req.isbn)}` : 'ISBN Pending'} | ${req.workFormat} | ${req.standard} ${req.iccProfile} | ${new Date().toISOString().slice(0, 10)} | ${escapePdf(req.versionLabel)}`;
  if (req.includeSlugLine) {
    ops.push(`BT /F1 7 Tf 0 0 0 1 k ${trimBox[0]} 6 Td (${slugLine}) Tj ET`);
  }

  ops.push(
    `BT /F1 12 Tf 0 0 0 1 k ${trimBox[0] + 36} ${trimBox[3] - 48} Td (${escapePdf(title)} - ${req.workFormat} [${req.standard} / ${req.iccProfile}]) Tj ET`
  );

  const streamContent = ops.join('\n');
  const objects = [
    `1 0 obj << /Type /Catalog /Pages 2 0 R /OutputIntents [<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (${escapePdf(req.iccProfile)}) /Info (${escapePdf(req.standard)} ${escapePdf(req.iccProfile)}) >>] >> endobj`,
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /TrimBox [${trimBox.join(' ')}] /BleedBox [${bleedBox.join(' ')}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj`,
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    `5 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.7\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xref = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return {
    pdfBuffer: Buffer.from(pdf, 'utf8'),
    geometry: { mediaWidthMm, mediaHeightMm, trimWidthMm, trimHeightMm, bleedMm, slugLine },
  };
}

export class DownloadsPrintStore {
  private readonly books = new Map<string, BookDownloadCatalogEntry>();
  private readonly slugIndex = new Map<string, string>();

  public registerBook(entry: Omit<BookDownloadCatalogEntry, 'updatedAt'>): BookDownloadCatalogEntry {
    const rec: BookDownloadCatalogEntry = {
      ...entry,
      updatedAt: new Date().toISOString(),
    };
    this.books.set(entry.bookId, rec);
    if (entry.slug) {
      this.slugIndex.set(entry.slug, entry.bookId);
    }
    return rec;
  }

  public registerPublishedBook(book: {
    id: string;
    slug?: string;
    ownerId: string;
    title: string;
    authorName: string;
    isbn?: string | null;
    isPaid?: boolean;
    allowDownload?: boolean;
    buyerOrdersByUserId?: Record<string, string>;
    memberUserIds?: string[];
    chapters: Array<{ id: string; title: string; html?: string; contentHtml?: string; order?: number }>;
  }): BookDownloadCatalogEntry {
    return this.registerBook({
      bookId: book.id,
      slug: book.slug,
      ownerId: book.ownerId,
      title: book.title || 'Untitled',
      authorName: book.authorName,
      isbn: book.isbn ?? null,
      isPaid: Boolean(book.isPaid),
      allowDownload: book.allowDownload ?? true,
      buyerOrdersByUserId: book.buyerOrdersByUserId ?? {},
      memberUserIds: book.memberUserIds ?? [],
      chapters: book.chapters.map((c, i) => ({
        id: c.id,
        title: c.title,
        html: c.html || c.contentHtml || '',
        order: c.order ?? i + 1,
      })),
    });
  }

  public addBuyer(bookId: string, userId: string, orderId: string): void {
    const b = this.getBook(bookId);
    if (!b) return;
    b.buyerOrdersByUserId[userId] = orderId;
    b.updatedAt = new Date().toISOString();
  }

  public addMember(bookId: string, userId: string): void {
    const b = this.getBook(bookId);
    if (!b) return;
    if (!b.memberUserIds.includes(userId)) {
      b.memberUserIds.push(userId);
      b.updatedAt = new Date().toISOString();
    }
  }

  /** Published books owned by one author (read-only; used by the author's own analytics). */
  public listBooksForOwner(ownerId: string): Array<Pick<BookDownloadCatalogEntry, 'bookId' | 'title' | 'slug'>> {
    if (!ownerId) return [];
    return Array.from(this.books.values()).filter((b) => b.ownerId === ownerId).map((b) => ({ bookId: b.bookId, title: b.title, slug: b.slug }));
  }

  public listAllBooks(): BookDownloadCatalogEntry[] {
    return Array.from(this.books.values());
  }

  public getBook(bookIdOrSlug: string): BookDownloadCatalogEntry | null {
    const direct = this.books.get(bookIdOrSlug);
    if (direct) return direct;
    const fromSlug = this.slugIndex.get(bookIdOrSlug);
    if (fromSlug) return this.books.get(fromSlug) ?? null;
    return null;
  }

  public setAllowDownload(
    bookId: string,
    allowDownload: boolean,
    actor: { id: string; role: string }
  ): BookDownloadCatalogEntry {
    const book = this.getBook(bookId);
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    if (!book || (!isStaff && book.ownerId !== actor.id)) {
      throw new DownloadsPrintError('BOOK_NOT_FOUND', 'Book not found', 404);
    }
    const updated: BookDownloadCatalogEntry = {
      ...book,
      allowDownload,
      updatedAt: new Date().toISOString(),
    };
    this.books.set(book.bookId, updated);
    return updated;
  }

  public checkReaderEntitlement(
    bookId: string,
    user: { id: string; email: string; name: string; role: string }
  ): { book: BookDownloadCatalogEntry; watermarked: boolean; orderId: string | null } {
    const book = this.getBook(bookId);
    if (!book) {
      throw new DownloadsPrintError('BOOK_NOT_FOUND', 'Book not found', 404);
    }
    if (!book.allowDownload) {
      throw new DownloadsPrintError(
        'DOWNLOAD_DISABLED',
        'Downloads are not enabled for this book',
        403
      );
    }

    const isStaff = user.role === 'admin' || user.role === 'super_admin';
    if (!book.isPaid) {
      return { book, watermarked: false, orderId: null };
    }

    const orderId = book.buyerOrdersByUserId[user.id] ?? null;
    const isMember = book.memberUserIds.includes(user.id);
    if (!isStaff && book.ownerId !== user.id && !orderId && !isMember) {
      throw new DownloadsPrintError(
        'ENTITLEMENT_REQUIRED',
        'Purchase or active membership is required to download this paid book',
        403
      );
    }

    return { book, watermarked: true, orderId };
  }

  public listReaderDownloadOptions(
    bookId: string,
    user: { id: string; email: string; name: string; role: string }
  ): ReaderDownloadOption[] {
    const { watermarked } = this.checkReaderEntitlement(bookId, user);
    const expiresAtMs = Date.now() + 10 * 60_000;
    const expiresAt = new Date(expiresAtMs).toISOString();

    const formats: Array<{ format: DigitalDownloadFormat; label: string }> = [
      { format: 'pdf_single', label: 'Digital PDF (Single Page)' },
      { format: 'pdf_spread', label: 'Digital PDF (Landscape Spread)' },
      { format: 'epub', label: 'EPUB (Reflowable E-Reader)' },
    ];

    return formats.map(({ format, label }) => {
      const token = signDownloadToken({ bookId, userId: user.id, format, expiresAtMs });
      return {
        format,
        label,
        watermarked,
        downloadUrl: `/api/books/${encodeURIComponent(bookId)}/downloads/${format}?token=${encodeURIComponent(token)}`,
        expiresAt,
      };
    });
  }

  public renderDigitalDownload(
    bookId: string,
    format: DigitalDownloadFormat,
    user: { id: string; email: string; name: string; role: string }
  ): { buffer: Buffer; contentType: string; filename: string; watermarked: boolean; watermarkLabel: string | null } {
    const { book, watermarked, orderId } = this.checkReaderEntitlement(bookId, user);
    const watermarkSettings = watermarked
      ? {
          enabled: true,
          text: `Licensed to ${user.name}`,
          layout: 'footer' as const,
          opacity: 0.18,
          fontSizePt: 10,
          color: '#666666',
          memberEmail: user.email,
          memberId: user.id,
          orderId: orderId ?? 'MEMBER',
          timestamp: new Date().toISOString().slice(0, 10),
        }
      : undefined;

    const watermarkLabel = watermarked ? WatermarkingEngine.formatText(watermarkSettings) : null;
    const chapters = book.chapters.map((c) => ({
      id: c.id,
      title: c.title,
      html: c.html,
      order: c.order,
    }));
    const safeId = book.bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'book';

    if (format === 'epub') {
      const buffer = EpubGenerator.generate({
        id: book.bookId,
        title: book.title,
        author: book.authorName,
        isbn: book.isbn ?? undefined,
        chapters,
        options: ExportOptionsSchema.parse({
          format: 'epub',
          watermark: watermarkSettings,
        }),
      });
      return {
        buffer,
        contentType: 'application/epub+zip',
        filename: `${safeId}.epub`,
        watermarked,
        watermarkLabel,
      };
    }

    const buffer = PdfGenerator.generate({
      id: book.bookId,
      title: book.title,
      author: book.authorName,
      isbn: book.isbn ?? undefined,
      chapters,
      options: ExportOptionsSchema.parse({
        format: 'pdf',
        trimId: format === 'pdf_spread' ? 'a4' : 'royal',
        printMarks: { cropMarks: false, bleedMarks: false, bleedMm: 0, registrationMarks: false },
        watermark: watermarkSettings,
      }),
    });
    return {
      buffer,
      contentType: 'application/pdf',
      filename: `${safeId}-${format}.pdf`,
      watermarked,
      watermarkLabel,
    };
  }

  public assertCanAccessPrint(bookId: string, actor: { id: string; role: string }): BookDownloadCatalogEntry | null {
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    const book = this.getBook(bookId) ?? null;
    if (isStaff) return book;
    if (book && book.ownerId === actor.id) return book;
    // Public/readers/strangers can NEVER access print-ready files!
    throw new DownloadsPrintError('PRINT_ACCESS_DENIED', 'Print files are restricted to author and staff', 404);
  }

  public async generatePrintPackage(
    bookId: string,
    rawInput: GeneratePrintPdfRequest,
    actor: { id: string; role: string },
    ghostscriptRunner?: (pdfBuffer: Buffer, standard: string, iccProfile: string) => Promise<Buffer | null>
  ) {
    const book = this.assertCanAccessPrint(bookId, actor);
    const parsed = GeneratePrintPdfRequestSchema.parse(rawInput);
    const preflight = runPrintPreflight(parsed);

    if (!preflight.passed && !parsed.overridePreflight) {
      throw new DownloadsPrintError(
        'PREFLIGHT_FAILED',
        'Print preflight check failed; resolve errors or explicitly override with warning',
        409
      );
    }

    if (!preflight.passed && parsed.overridePreflight) {
      await logAuditEvent({
        userId: actor.id,
        action: 'print_preflight_overridden',
        resourceType: 'book_print',
        resourceId: bookId,
        details: {
          workFormat: parsed.workFormat,
          errorsCount: preflight.errorsCount,
          reason: parsed.overrideReason ?? 'Manual preflight override',
        },
      });
    }

    const title = parsed.title ?? book?.title ?? `WAIMS Publication ${bookId}`;
    const built = buildPrintReadyPdfBuffer(parsed, title);
    let finalPdf = built.pdfBuffer;
    let cmykConvertedViaGhostscript = false;

    if (parsed.requireGhostscriptCmyk) {
      if (!ghostscriptRunner) {
        throw new DownloadsPrintError(
          'GHOSTSCRIPT_UNAVAILABLE',
          'Ghostscript CMYK/PDF-X conversion worker is unavailable',
          503
        );
      }
      const converted = await ghostscriptRunner(finalPdf, parsed.standard, parsed.iccProfile);
      if (!converted) {
        throw new DownloadsPrintError(
          'GHOSTSCRIPT_UNAVAILABLE',
          'Ghostscript CMYK/PDF-X conversion worker is unavailable',
          503
        );
      }
      finalPdf = converted;
      cmykConvertedViaGhostscript = true;
    }

    await logAuditEvent({
      userId: actor.id,
      action: 'print_pdf_generated',
      resourceType: 'book_print',
      resourceId: bookId,
      details: {
        workFormat: parsed.workFormat,
        standard: parsed.standard,
        iccProfile: parsed.iccProfile,
        cmykConvertedViaGhostscript,
        preflightPassed: preflight.passed,
      },
    });

    return {
      bookId,
      workFormat: parsed.workFormat,
      standard: parsed.standard,
      iccProfile: parsed.iccProfile,
      cmykConvertedViaGhostscript,
      preflight,
      geometry: built.geometry,
      pdfBase64: finalPdf.toString('base64'),
    };
  }

  public updateBookIdentifiers(
    bookIdOrSlug: string,
    identifiers: { isbn?: string | null; doi?: string | null }
  ): BookDownloadCatalogEntry | null {
    const book = this.getBook(bookIdOrSlug);
    if (!book) return null;
    if (identifiers.isbn !== undefined) book.isbn = identifiers.isbn;
    if (identifiers.doi !== undefined) (book as unknown as Record<string, unknown>).doi = identifiers.doi;
    book.updatedAt = new Date().toISOString();
    return book;
  }

  public clear(): void {
    this.books.clear();
    this.slugIndex.clear();
  }
}

const g_dlPrint = globalThis as unknown as { __waimsDownloadsPrintStore?: DownloadsPrintStore };
export const defaultDownloadsPrintStore: DownloadsPrintStore =
  (g_dlPrint.__waimsDownloadsPrintStore ??= new DownloadsPrintStore());
