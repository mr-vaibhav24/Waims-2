import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateCoverGeometry,
  calculateEffectiveDpi,
  calculateSpineWidthMm,
  defaultCoverStudioStore,
} from './store';

function makePngWithDimensions(width: number, height: number): string {
  const buf = Buffer.alloc(32);
  // PNG signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR length + type
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf.toString('base64');
}

describe('P2-T25b Cover Design Storage, Spine/DPI Maths & Render Store', () => {
  beforeEach(() => {
    defaultCoverStudioStore.clear();
  });

  it('computes exact spine width from page count & paper stock and checks 300 DPI print readiness', () => {
    // 200 pages = 100 sheets * 0.105mm (cream 80gsm) + 0.5mm paperback = 11.00 mm
    expect(
      calculateSpineWidthMm({ pageCount: 200, paperStock: 'cream_80gsm', bindingType: 'paperback' })
    ).toBe(11);
    // Hardcover adds 4.0mm board allowance -> 14.50 mm
    expect(
      calculateSpineWidthMm({ pageCount: 200, paperStock: 'cream_80gsm', bindingType: 'hardcover' })
    ).toBe(14.5);

    const geom = calculateCoverGeometry({
      trimWidthMm: 152.4,
      trimHeightMm: 228.6,
      pageCount: 200,
      paperStock: 'cream_80gsm',
      bindingType: 'paperback',
      bleedMm: 3,
    });
    expect(geom.spineWidthMm).toBe(11);
    expect(geom.fullWrapWidthMm).toBeCloseTo(152.4 * 2 + 11 + 6, 2);
    expect(geom.fullWrapHeightMm).toBeCloseTo(228.6 + 6, 2);

    // 1872x2772 px at 158.4x234.6mm => 300 DPI (pass); 600x900 => 96 DPI (fail)
    expect(
      calculateEffectiveDpi({ widthPx: 1872, heightPx: 2772, targetWidthMm: 158.4, targetHeightMm: 234.6 })
    ).toBeGreaterThanOrEqual(300);
    expect(
      calculateEffectiveDpi({ widthPx: 600, heightPx: 900, targetWidthMm: 158.4, targetHeightMm: 234.6 })
    ).toBeLessThan(150);
  });

  it('stores 4 designs with one active, validates uploads, rejects low-DPI warnings, renders ebook/thumb/print wrap, and enforces A01 404', () => {
    const owner = { id: 'author-1', role: 'author' };
    const stranger = { id: 'author-2', role: 'author' };
    const bookId = 'book-cover-1';

    // Reject spoofed non-image upload
    expect(() =>
      defaultCoverStudioStore.uploadAsset(
        bookId,
        { filename: 'evil.png', contentBase64: Buffer.from('not-a-png').toString('base64') },
        owner
      )
    ).toThrow();

    // Valid high-res PNG upload (2000x3000 -> >300 DPI)
    const hiRes = defaultCoverStudioStore.uploadAsset(
      bookId,
      { filename: 'bg-hires.png', contentBase64: makePngWithDimensions(2000, 3000) },
      owner
    );
    expect(hiRes.meetsPrintDpi).toBe(true);
    expect(hiRes.metadataStripped).toBe(true);
    expect(hiRes.isPublic).toBe(false);

    // Create 4 designs (first is active by default), activate #3
    const d1 = defaultCoverStudioStore.createDesign(
      bookId,
      {
        name: 'Design A',
        pageCount: 240,
        layers: [{ id: 'bg', kind: 'background_image', assetId: hiRes.id }],
      },
      owner
    );
    const d2 = defaultCoverStudioStore.duplicateDesign(bookId, d1.id, owner, 'Design B');
    const d3 = defaultCoverStudioStore.duplicateDesign(bookId, d1.id, owner, 'Design C');
    defaultCoverStudioStore.duplicateDesign(bookId, d1.id, owner, 'Design D');

    expect(defaultCoverStudioStore.listDesigns(bookId, owner).designs).toHaveLength(4);
    expect(defaultCoverStudioStore.listDesigns(bookId, owner).activeDesignId).toBe(d1.id);

    defaultCoverStudioStore.activateDesign(bookId, d3.id, owner);
    const listed = defaultCoverStudioStore.listDesigns(bookId, owner);
    expect(listed.activeDesignId).toBe(d3.id);
    expect(listed.designs.filter((d) => d.isActive)).toHaveLength(1);
    expect(d2.isActive).toBe(false);

    // Stranger gets 404
    expect(() => defaultCoverStudioStore.listDesigns(bookId, stranger)).toThrow();

    // Render outputs
    const rendered = defaultCoverStudioStore.renderOutputs(bookId, d3.id, owner);
    expect(rendered.ebookCover.widthPx).toBe(1600);
    expect(rendered.ebookCover.heightPx).toBe(2560);
    expect(rendered.catalogueThumbnail.widthPx).toBe(400);
    expect(rendered.printWrap.dpiPassed).toBe(true);
    expect(Buffer.from(rendered.printWrap.pdfBase64, 'base64').toString('utf8').startsWith('%PDF-1.7')).toBe(true);
  });

  it('R8: stores cover image bytes server-side, supports downscaled uploads with original DPI, and serves via signed URL', () => {
    const owner = { id: 'author-r8', role: 'author' };
    const stranger = { id: 'author-other', role: 'author' };
    const bookId = 'book-cover-r8';

    // Downscaled upload: 400x600 preview uploaded (< 100 KB) with original 2400x3600 px metadata
    const downscaled = defaultCoverStudioStore.uploadAsset(
      bookId,
      {
        filename: 'fast-cover.png',
        contentBase64: makePngWithDimensions(400, 600),
        originalWidthPx: 2400,
        originalHeightPx: 3600,
      },
      owner
    );

    expect(downscaled.originalWidthPx).toBe(2400);
    expect(downscaled.originalHeightPx).toBe(3600);
    expect(downscaled.meetsPrintDpi).toBe(true);
    expect(downscaled.signedUrl).toContain(`/api/studio/books/${bookId}/covers/assets/${downscaled.id}?`);

    // Retrieve bytes via owner actor
    const bytesByOwner = defaultCoverStudioStore.getAssetBytes(bookId, downscaled.id, { actor: owner });
    expect(bytesByOwner.mimeType).toBe('image/png');
    expect(bytesByOwner.buffer.length).toBeGreaterThan(0);

    // Stranger actor gets 404 (private item concealed)
    expect(() =>
      defaultCoverStudioStore.getAssetBytes(bookId, downscaled.id, { actor: stranger })
    ).toThrow();

    // Retrieve bytes via valid signed URL
    const url = new URL(`http://localhost${downscaled.signedUrl}`);
    const expires = parseInt(url.searchParams.get('expires')!, 10);
    const signature = url.searchParams.get('sig')!;

    const bytesBySignedUrl = defaultCoverStudioStore.getAssetBytes(bookId, downscaled.id, {
      sig: { expires, signature },
    });
    expect(bytesBySignedUrl.buffer.length).toBe(bytesByOwner.buffer.length);

    // Tampered signature rejected with 404
    const tamperedSig = `${signature.slice(0, -1)}${signature.endsWith('a') ? 'b' : 'a'}`;
    expect(() =>
      defaultCoverStudioStore.getAssetBytes(bookId, downscaled.id, {
        sig: { expires, signature: tamperedSig },
      })
    ).toThrow();

    // Expired signed URL rejected
    expect(() =>
      defaultCoverStudioStore.getAssetBytes(bookId, downscaled.id, {
        sig: { expires: expires - 7200, signature },
      })
    ).toThrow();
  });
});
