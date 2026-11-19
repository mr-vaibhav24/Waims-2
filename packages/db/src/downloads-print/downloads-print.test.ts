import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildPrintReadyPdfBuffer,
  defaultDownloadsPrintStore,
  runPrintPreflight,
  signDownloadToken,
  verifyDownloadToken,
} from './engine';

describe('P2-T26 Downloads & Print-Ready PDF/X Pipeline', () => {
  beforeEach(() => {
    defaultDownloadsPrintStore.clear();
  });

  it('enforces download toggle, free vs paid buyer/member entitlements, personal watermarks, and signed tokens', () => {
    defaultDownloadsPrintStore.registerBook({
      bookId: 'book-paid-1',
      ownerId: 'author-1',
      title: 'Indian Economic History',
      authorName: 'Dr. Kavita Rao',
      isbn: '978-81-990001-2-3',
      isPaid: true,
      allowDownload: false,
      buyerOrdersByUserId: { 'buyer-1': 'ORD-991' },
      memberUserIds: ['member-1'],
      chapters: [{ id: 'ch-1', title: 'Chapter 1', html: '<p>Economic reforms and trade.</p>', order: 1 }],
    });

    const buyer = { id: 'buyer-1', email: 'buyer@example.test', name: 'Buyer One', role: 'reader' };
    const nonBuyer = { id: 'reader-2', email: 'r2@example.test', name: 'Reader Two', role: 'reader' };

    // Disabled download -> 403 DOWNLOAD_DISABLED
    expect(() => defaultDownloadsPrintStore.listReaderDownloadOptions('book-paid-1', buyer)).toThrow();

    // Author enables downloads
    defaultDownloadsPrintStore.setAllowDownload('book-paid-1', true, { id: 'author-1', role: 'author' });

    // Non-buyer reader still denied -> 403 ENTITLEMENT_REQUIRED
    expect(() => defaultDownloadsPrintStore.listReaderDownloadOptions('book-paid-1', nonBuyer)).toThrow();

    // Buyer gets 3 formats (PDF single, PDF spread, EPUB — NO offline flip-book!)
    const options = defaultDownloadsPrintStore.listReaderDownloadOptions('book-paid-1', buyer);
    expect(options.map((o) => o.format)).toEqual(['pdf_single', 'pdf_spread', 'epub']);
    expect(options.every((o) => o.watermarked)).toBe(true);

    // Watermarked PDF & EPUB render cleanly
    const pdfOut = defaultDownloadsPrintStore.renderDigitalDownload('book-paid-1', 'pdf_single', buyer);
    expect(pdfOut.watermarked).toBe(true);
    expect(pdfOut.watermarkLabel).toContain('ORD-991');
    expect(pdfOut.buffer.toString('utf8').startsWith('%PDF-')).toBe(true);

    const epubOut = defaultDownloadsPrintStore.renderDigitalDownload('book-paid-1', 'epub', buyer);
    expect(epubOut.contentType).toBe('application/epub+zip');
    expect(epubOut.buffer.length).toBeGreaterThan(100);

    // Signed token verification
    const tok = signDownloadToken({
      bookId: 'book-paid-1',
      userId: buyer.id,
      format: 'pdf_single',
      expiresAtMs: Date.now() + 60_000,
    });
    expect(verifyDownloadToken(tok, { bookId: 'book-paid-1', userId: buyer.id, format: 'pdf_single' })).toBe(true);
    expect(verifyDownloadToken(tok, { bookId: 'book-paid-1', userId: nonBuyer.id, format: 'pdf_single' })).toBe(false);
  });

  it('catches low-DPI / RGB / bleed errors in preflight, blocks public print access, and emits TrimBox/BleedBox/slug PDF/X', async () => {
    defaultDownloadsPrintStore.registerBook({
      bookId: 'book-print-1',
      ownerId: 'author-1',
      title: 'Botany of the Himalayas',
      authorName: 'A. Sharma',
      isbn: '978-81-990001-9-9',
      isPaid: false,
      allowDownload: true,
      buyerOrdersByUserId: {},
      memberUserIds: [],
      chapters: [],
    });

    // Preflight catches low-DPI image & RGB colour space & missing bleed
    const failed = runPrintPreflight({
      workFormat: 'book_interior',
      standard: 'PDF/X-4',
      iccProfile: 'FOGRA39',
      bleedMm: 0,
      hasRgbElements: true,
      images: [
        {
          name: 'fig1.jpg',
          widthPx: 600,
          heightPx: 600,
          targetWidthMm: 100,
          targetHeightMm: 100,
          colorSpace: 'RGB',
        },
      ],
    });
    expect(failed.passed).toBe(false);
    expect(failed.errorsCount).toBeGreaterThanOrEqual(3);
    const cmykCheck = failed.checks.find((c) => c.id === 'cmyk_colorspace');
    expect(cmykCheck?.detail).toBe('1 RGB image(s) and RGB vector elements detected');

    // Vector-only RGB failure wording check (R1)
    const failedVectorOnly = runPrintPreflight({
      workFormat: 'book_interior',
      standard: 'PDF/X-4',
      iccProfile: 'FOGRA39',
      bleedMm: 3,
      hasRgbElements: true,
      images: [],
    });
    const cmykVector = failedVectorOnly.checks.find((c) => c.id === 'cmyk_colorspace');
    expect(cmykVector?.passed).toBe(false);
    expect(cmykVector?.detail).toBe('RGB vector elements or text detected');

    // Public/reader cannot generate print PDF -> 404 PRINT_ACCESS_DENIED
    await expect(
      defaultDownloadsPrintStore.generatePrintPackage(
        'book-print-1',
        { workFormat: 'book_interior', bleedMm: 3, hasRgbElements: false },
        { id: 'reader-99', role: 'reader' }
      )
    ).rejects.toMatchObject({ code: 'PRINT_ACCESS_DENIED', status: 404 });

    // Author generates passing PDF/X-4 with FOGRA39, 3mm bleed, TrimBox, BleedBox & slug line
    const gen = await defaultDownloadsPrintStore.generatePrintPackage(
      'book-print-1',
      {
        workFormat: 'book_interior',
        standard: 'PDF/X-4',
        iccProfile: 'FOGRA39',
        bleedMm: 3,
        hasRgbElements: false,
        isbn: '978-81-990001-9-9',
      },
      { id: 'author-1', role: 'author' }
    );
    expect(gen.preflight.passed).toBe(true);
    const pdfText = Buffer.from(gen.pdfBase64, 'base64').toString('utf8');
    expect(pdfText).toContain('/GTS_PDFX');
    expect(pdfText).toContain('/TrimBox');
    expect(pdfText).toContain('/BleedBox');
    expect(pdfText).toContain('FOGRA39');
    expect(gen.geometry.slugLine).toContain('978-81-990001-9-9');

    // Direct helper check for article A4 without bleed
    const a4 = buildPrintReadyPdfBuffer(
      {
        workFormat: 'article_a4',
        standard: 'PDF/X-4',
        iccProfile: 'FOGRA39',
        trimWidthMm: 210,
        trimHeightMm: 297,
        bleedMm: 0,
        pageCount: 12,
        fontsEmbedded: true,
        hasRgbElements: false,
        maxInkCoveragePct: 240,
        images: [],
        versionLabel: 'v1.0',
        includeCropMarks: false,
        includeRegistrationMarks: false,
        includeColorBars: false,
        includeSlugLine: true,
        overridePreflight: false,
        requireGhostscriptCmyk: false,
      },
      'Research Article'
    );
    expect(a4.geometry.trimWidthMm).toBe(210);
    expect(a4.geometry.trimHeightMm).toBe(297);
  });

  it('R1: registers published books by id and slug, managing buyers and members', () => {
    defaultDownloadsPrintStore.registerPublishedBook({
      id: 'pub-book-100',
      slug: 'ancient-indian-physics',
      ownerId: 'author-88',
      title: 'Ancient Indian Physics',
      authorName: 'Dr. Arya',
      isbn: '978-81-990001-3-0',
      isPaid: true,
      allowDownload: true,
      chapters: [{ id: 'ch-1', title: 'Atoms and Motion', html: '<p>Vaisheshika sutras.</p>' }],
    });

    const buyer = { id: 'reader-buyer', email: 'b@test.com', name: 'Buyer', role: 'reader' };
    const member = { id: 'reader-member', email: 'm@test.com', name: 'Member', role: 'reader' };

    // Initially denied for paid book before purchase/membership
    expect(() => defaultDownloadsPrintStore.checkReaderEntitlement('pub-book-100', buyer)).toThrow();
    expect(() => defaultDownloadsPrintStore.checkReaderEntitlement('ancient-indian-physics', buyer)).toThrow();

    // Add buyer via slug lookup
    defaultDownloadsPrintStore.addBuyer('ancient-indian-physics', 'reader-buyer', 'ORD-555');
    const entBuyer = defaultDownloadsPrintStore.checkReaderEntitlement('ancient-indian-physics', buyer);
    expect(entBuyer.watermarked).toBe(true);
    expect(entBuyer.orderId).toBe('ORD-555');

    // Add member via id lookup
    defaultDownloadsPrintStore.addMember('pub-book-100', 'reader-member');
    const entMember = defaultDownloadsPrintStore.checkReaderEntitlement('ancient-indian-physics', member);
    expect(entMember.watermarked).toBe(true);

    // List download options via slug
    const opts = defaultDownloadsPrintStore.listReaderDownloadOptions('ancient-indian-physics', buyer);
    expect(opts).toHaveLength(3);
  });
});
