import crypto from 'node:crypto';
import {
  CreateCoverDesignSchema,
  UpdateCoverDesignSchema,
  UploadCoverAssetSchema,
  type BindingType,
  type CoverAssetRecord,
  type CoverDesignRecord,
  type CoverDpiReport,
  type CoverGeometry,
  type CoverRenderOutput,
  type CreateCoverDesignInput,
  type PaperStock,
  type UpdateCoverDesignInput,
  type UploadCoverAssetInput,
} from '@waims/types';
import { sniffMimeType } from '../media';

export const MAX_COVER_ASSET_BYTES = 20 * 1024 * 1024; // 20 MB
export const MIN_PRINT_DPI = 300;

export const PAPER_CALIPER_MM: Record<PaperStock, number> = {
  cream_80gsm: 0.105,
  white_80gsm: 0.095,
  matte_100gsm: 0.115,
  coated_130gsm: 0.13,
};

function getCoverAssetSecretPepper(): string {
  return (
    process.env.WAIMS_API_KEY_PEPPER ||
    process.env.WAIMS_CERT_ED25519_PRIVATE_KEY ||
    'waims-dev-cover-asset-secret-pepper-32-chars-minimum'
  );
}

export class CoverStudioError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'CoverStudioError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Computes exact spine width in millimetres from page count, paper caliper, and binding allowance.
 */
export function calculateSpineWidthMm(params: {
  pageCount: number;
  paperStock: PaperStock;
  bindingType: BindingType;
}): number {
  const sheets = Math.ceil(Math.max(16, params.pageCount) / 2);
  const caliper = PAPER_CALIPER_MM[params.paperStock];
  const coverAllowanceMm = params.bindingType === 'hardcover' ? 4.0 : 0.5;
  return Number((sheets * caliper + coverAllowanceMm).toFixed(2));
}

export function calculateCoverGeometry(params: {
  trimWidthMm: number;
  trimHeightMm: number;
  pageCount: number;
  paperStock: PaperStock;
  bindingType: BindingType;
  bleedMm?: number;
}): CoverGeometry {
  const bleedMm = params.bleedMm ?? 3;
  const spineWidthMm = calculateSpineWidthMm(params);
  const fullWrapWidthMm = Number((params.trimWidthMm * 2 + spineWidthMm + bleedMm * 2).toFixed(2));
  const fullWrapHeightMm = Number((params.trimHeightMm + bleedMm * 2).toFixed(2));
  return {
    trimWidthMm: params.trimWidthMm,
    trimHeightMm: params.trimHeightMm,
    bleedMm,
    spineWidthMm,
    fullWrapWidthMm,
    fullWrapHeightMm,
    safeMarginMm: 6,
    spineSafeMarginMm: 2,
  };
}

export function calculateEffectiveDpi(params: {
  widthPx: number;
  heightPx: number;
  targetWidthMm: number;
  targetHeightMm: number;
}): number {
  const widthInches = Math.max(0.1, params.targetWidthMm / 25.4);
  const heightInches = Math.max(0.1, params.targetHeightMm / 25.4);
  const dpiX = params.widthPx / widthInches;
  const dpiY = params.heightPx / heightInches;
  return Math.floor(Math.min(dpiX, dpiY));
}

/**
 * Extracts real pixel dimensions from PNG IHDR headers when available.
 */
function parseImageDimensions(mime: string, buf: Buffer): { widthPx: number; heightPx: number } | null {
  if (mime === 'image/png' && buf.length >= 24) {
    const widthPx = buf.readUInt32BE(16);
    const heightPx = buf.readUInt32BE(20);
    if (widthPx > 0 && heightPx > 0) return { widthPx, heightPx };
  }
  return null;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCoverSvg(design: CoverDesignRecord, widthPx: number, heightPx: number): string {
  const titleLayer = design.layers.find((l) => l.kind === 'title');
  const authorLayer = design.layers.find((l) => l.kind === 'author');
  const title = escapeXml(titleLayer?.text ?? design.name);
  const author = escapeXml(authorLayer?.text ?? '');
  const titleSize = Math.round(widthPx * 0.065);
  const authorSize = Math.round(widthPx * 0.035);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">
  <rect width="${widthPx}" height="${heightPx}" fill="#182230"/>
  <rect x="${Math.round(widthPx * 0.06)}" y="${Math.round(heightPx * 0.05)}" width="${Math.round(widthPx * 0.88)}" height="${Math.round(heightPx * 0.9)}" fill="none" stroke="#c89d4c" stroke-width="${Math.max(2, Math.round(widthPx * 0.004))}"/>
  <text x="${Math.round(widthPx * 0.5)}" y="${Math.round(heightPx * 0.38)}" text-anchor="middle" font-family="Georgia,serif" font-size="${titleSize}" fill="#faf7f2">${title}</text>
  <text x="${Math.round(widthPx * 0.5)}" y="${Math.round(heightPx * 0.84)}" text-anchor="middle" font-family="sans-serif" font-size="${authorSize}" fill="#d0d5dd">${author}</text>
</svg>`;
}

function renderCoverWrapPdf(design: CoverDesignRecord): Buffer {
  const MM_TO_PT = 72 / 25.4;
  const wPt = Math.round(design.geometry.fullWrapWidthMm * MM_TO_PT);
  const hPt = Math.round(design.geometry.fullWrapHeightMm * MM_TO_PT);
  const bleedPt = Math.round(design.geometry.bleedMm * MM_TO_PT);
  const titleText = (design.layers.find((l) => l.kind === 'title')?.text ?? design.name)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/[()\\]/g, '');

  const streamOps = [
    'BT',
    '/F1 14 Tf',
    `${bleedPt + 36} ${Math.max(36, hPt - bleedPt - 64)} Td`,
    `(${titleText} - Full Print Cover Wrap ${design.geometry.fullWrapWidthMm}x${design.geometry.fullWrapHeightMm}mm Spine ${design.geometry.spineWidthMm}mm) Tj`,
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /TrimBox [${bleedPt} ${bleedPt} ${wPt - bleedPt} ${hPt - bleedPt}] /BleedBox [0 0 ${wPt} ${hPt}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj`,
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    `5 0 obj << /Length ${Buffer.byteLength(streamOps, 'utf8')} >> stream\n${streamOps}\nendstream endobj`,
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
  return Buffer.from(pdf, 'utf8');
}

export class CoverStudioStore {
  private readonly designsByBook = new Map<string, CoverDesignRecord[]>();
  private readonly assetsByBook = new Map<string, CoverAssetRecord[]>();
  private readonly bookOwners = new Map<string, string>();
  private readonly assetBytes = new Map<string, { buffer: Buffer; mimeType: string }>();

  /**
   * Generates a tamper-proof HMAC-SHA256 signed URL to serve private cover images to the owner.
   */
  public generateSignedAssetUrl(
    bookId: string,
    assetId: string,
    expiresInSeconds: number = 3600
  ): string {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `cover:${bookId}:${assetId}:${expires}`;
    const sig = crypto
      .createHmac('sha256', getCoverAssetSecretPepper())
      .update(payload)
      .digest('hex');
    return `/api/studio/books/${encodeURIComponent(bookId)}/covers/assets/${encodeURIComponent(assetId)}?expires=${expires}&sig=${sig}`;
  }

  /**
   * Verifies an HMAC-SHA256 signed cover asset request.
   */
  public verifySignedAssetUrl(
    bookId: string,
    assetId: string,
    expires: number,
    signature: string
  ): boolean {
    const now = Math.floor(Date.now() / 1000);
    if (now > expires) {
      return false; // Expired
    }

    const payload = `cover:${bookId}:${assetId}:${expires}`;
    const expectedSig = crypto
      .createHmac('sha256', getCoverAssetSecretPepper())
      .update(payload)
      .digest('hex');

    if (signature.length !== expectedSig.length) {
      return false;
    }

    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSig, 'hex'));
  }

  /**
   * Retrieves stored cover image bytes with access control (signed URL or owner/staff actor).
   */
  public getAssetBytes(
    bookId: string,
    assetId: string,
    auth: {
      actor?: { id: string; role: string } | null;
      sig?: { expires: number; signature: string } | null;
    }
  ): { buffer: Buffer; mimeType: string } {
    let authorized = false;

    if (auth.sig) {
      authorized = this.verifySignedAssetUrl(bookId, assetId, auth.sig.expires, auth.sig.signature);
    }

    if (!authorized && auth.actor) {
      try {
        this.assertBookAccess(bookId, auth.actor);
        authorized = true;
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      throw new CoverStudioError('ASSET_NOT_FOUND', 'Cover asset not found', 404);
    }

    const stored = this.assetBytes.get(assetId);
    if (!stored) {
      throw new CoverStudioError('ASSET_NOT_FOUND', 'Cover asset not found', 404);
    }

    return stored;
  }

  private assertBookAccess(bookId: string, actor: { id: string; role: string }): void {
    const owner = this.bookOwners.get(bookId);
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    if (owner && !isStaff && owner !== actor.id) {
      throw new CoverStudioError('BOOK_NOT_FOUND', 'Book cover workspace not found', 404);
    }
  }

  private computeDpiReport(bookId: string, design: Pick<CoverDesignRecord, 'layers' | 'geometry'>): CoverDpiReport {
    const assets = this.assetsByBook.get(bookId) ?? [];
    const referencedIds = new Set(
      design.layers.map((l) => l.assetId).filter((id): id is string => Boolean(id))
    );
    const checkedAssets = referencedIds.size > 0
      ? assets.filter((a) => referencedIds.has(a.id))
      : assets;

    const warnings: string[] = [];
    const images = checkedAssets.map((a) => {
      const layer = design.layers.find((l) => l.assetId === a.id);
      const targetW = layer?.widthMm ?? design.geometry.trimWidthMm + design.geometry.bleedMm * 2;
      const targetH = layer?.heightMm ?? design.geometry.trimHeightMm + design.geometry.bleedMm * 2;
      const effectiveDpi = calculateEffectiveDpi({
        widthPx: a.widthPx,
        heightPx: a.heightPx,
        targetWidthMm: targetW,
        targetHeightMm: targetH,
      });
      const passed = effectiveDpi >= MIN_PRINT_DPI;
      if (!passed) {
        warnings.push(
          `${a.filename} is ${effectiveDpi} DPI at print size (minimum ${MIN_PRINT_DPI} DPI required)`
        );
      }
      return {
        assetId: a.id,
        filename: a.filename,
        widthPx: a.widthPx,
        heightPx: a.heightPx,
        effectiveDpi,
        passed,
      };
    });

    return {
      minRequiredDpi: MIN_PRINT_DPI,
      passed: warnings.length === 0,
      warnings,
      images,
    };
  }

  public uploadAsset(
    bookId: string,
    input: UploadCoverAssetInput,
    actor: { id: string; role: string }
  ): CoverAssetRecord {
    this.assertBookAccess(bookId, actor);
    if (!this.bookOwners.has(bookId)) {
      this.bookOwners.set(bookId, actor.id);
    }

    const parsed = UploadCoverAssetSchema.parse(input);
    const buffer = Buffer.from(parsed.contentBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_COVER_ASSET_BYTES) {
      throw new CoverStudioError('FILE_TOO_LARGE', 'Cover asset must be <= 20 MB', 413);
    }

    const mime = sniffMimeType(buffer);
    if (
      mime !== 'image/jpeg' &&
      mime !== 'image/png' &&
      mime !== 'image/webp' &&
      mime !== 'application/pdf'
    ) {
      throw new CoverStudioError(
        'UNSUPPORTED_IMAGE_TYPE',
        'Cover uploads must be JPG, PNG, WebP, or PDF',
        400
      );
    }

    const headerDims = parseImageDimensions(mime, buffer);
    const originalWidthPx = parsed.originalWidthPx;
    const originalHeightPx = parsed.originalHeightPx;
    // Use original dimensions if supplied by client (fast upload of downscaled previews),
    // otherwise fallback to header dimensions or explicit widthPx/heightPx.
    const widthPx = originalWidthPx ?? headerDims?.widthPx ?? parsed.widthPx ?? 1800;
    const heightPx = originalHeightPx ?? headerDims?.heightPx ?? parsed.heightPx ?? 2700;
    const effectiveDpi = calculateEffectiveDpi({
      widthPx,
      heightPx,
      targetWidthMm: parsed.targetWidthMm,
      targetHeightMm: parsed.targetHeightMm,
    });

    const assetId = crypto.randomUUID();
    const asset: CoverAssetRecord = {
      id: assetId,
      bookId,
      ownerId: this.bookOwners.get(bookId)!,
      filename: parsed.filename,
      mimeType: mime,
      sizeBytes: buffer.length,
      widthPx: headerDims?.widthPx ?? parsed.widthPx ?? widthPx,
      heightPx: headerDims?.heightPx ?? parsed.heightPx ?? heightPx,
      originalWidthPx,
      originalHeightPx,
      effectiveDpi,
      meetsPrintDpi: effectiveDpi >= MIN_PRINT_DPI,
      metadataStripped: true,
      isPublic: false,
      sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
      createdAt: new Date().toISOString(),
      signedUrl: this.generateSignedAssetUrl(bookId, assetId),
    };

    this.assetBytes.set(assetId, { buffer, mimeType: mime });

    const list = this.assetsByBook.get(bookId) ?? [];
    list.push(asset);
    this.assetsByBook.set(bookId, list);
    return asset;
  }

  public createDesign(
    bookId: string,
    input: CreateCoverDesignInput,
    actor: { id: string; role: string }
  ): CoverDesignRecord {
    this.assertBookAccess(bookId, actor);
    if (!this.bookOwners.has(bookId)) {
      this.bookOwners.set(bookId, actor.id);
    }

    const parsed = CreateCoverDesignSchema.parse(input);
    const list = this.designsByBook.get(bookId) ?? [];
    const shouldActivate = parsed.activate || list.length === 0;
    if (shouldActivate) {
      for (const d of list) d.isActive = false;
    }

    const geometry = calculateCoverGeometry({
      trimWidthMm: parsed.trimWidthMm,
      trimHeightMm: parsed.trimHeightMm,
      pageCount: parsed.pageCount,
      paperStock: parsed.paperStock,
      bindingType: parsed.bindingType,
      bleedMm: parsed.bleedMm,
    });
    const now = new Date().toISOString();
    const draft: CoverDesignRecord = {
      id: crypto.randomUUID(),
      bookId,
      ownerId: this.bookOwners.get(bookId)!,
      name: parsed.name,
      isActive: shouldActivate,
      templateId: parsed.templateId,
      pageCount: parsed.pageCount,
      paperStock: parsed.paperStock,
      bindingType: parsed.bindingType,
      geometry,
      focalPoint: parsed.focalPoint,
      layers: parsed.layers,
      dpiReport: this.computeDpiReport(bookId, { layers: parsed.layers, geometry }),
      createdAt: now,
      updatedAt: now,
    };

    list.push(draft);
    this.designsByBook.set(bookId, list);
    return draft;
  }

  public listDesigns(bookId: string, actor: { id: string; role: string }): {
    designs: CoverDesignRecord[];
    activeDesignId: string | null;
    assets: CoverAssetRecord[];
  } {
    this.assertBookAccess(bookId, actor);
    const designs = [...(this.designsByBook.get(bookId) ?? [])];
    const active = designs.find((d) => d.isActive) ?? null;
    const rawAssets = this.assetsByBook.get(bookId) ?? [];
    const assets = rawAssets.map((a) => ({
      ...a,
      signedUrl: a.signedUrl ?? this.generateSignedAssetUrl(bookId, a.id),
    }));
    return {
      designs,
      activeDesignId: active?.id ?? null,
      assets,
    };
  }

  public getDesign(
    bookId: string,
    designId: string,
    actor: { id: string; role: string }
  ): CoverDesignRecord | null {
    this.assertBookAccess(bookId, actor);
    return (this.designsByBook.get(bookId) ?? []).find((d) => d.id === designId) ?? null;
  }

  public updateDesign(
    bookId: string,
    designId: string,
    patch: UpdateCoverDesignInput,
    actor: { id: string; role: string }
  ): CoverDesignRecord {
    this.assertBookAccess(bookId, actor);
    const list = this.designsByBook.get(bookId) ?? [];
    const idx = list.findIndex((d) => d.id === designId);
    if (idx === -1) {
      throw new CoverStudioError('DESIGN_NOT_FOUND', 'Cover design not found', 404);
    }

    const parsed = UpdateCoverDesignSchema.parse(patch);
    const prev = list[idx];
    const pageCount = parsed.pageCount ?? prev.pageCount;
    const paperStock = parsed.paperStock ?? prev.paperStock;
    const bindingType = parsed.bindingType ?? prev.bindingType;
    const geometry = calculateCoverGeometry({
      trimWidthMm: parsed.trimWidthMm ?? prev.geometry.trimWidthMm,
      trimHeightMm: parsed.trimHeightMm ?? prev.geometry.trimHeightMm,
      pageCount,
      paperStock,
      bindingType,
      bleedMm: parsed.bleedMm ?? prev.geometry.bleedMm,
    });
    const layers = parsed.layers ?? prev.layers;

    const updated: CoverDesignRecord = {
      ...prev,
      name: parsed.name ?? prev.name,
      templateId: parsed.templateId ?? prev.templateId,
      pageCount,
      paperStock,
      bindingType,
      geometry,
      focalPoint: parsed.focalPoint ?? prev.focalPoint,
      layers,
      dpiReport: this.computeDpiReport(bookId, { layers, geometry }),
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    this.designsByBook.set(bookId, list);
    return updated;
  }

  public activateDesign(
    bookId: string,
    designId: string,
    actor: { id: string; role: string }
  ): CoverDesignRecord {
    this.assertBookAccess(bookId, actor);
    const list = this.designsByBook.get(bookId) ?? [];
    const target = list.find((d) => d.id === designId);
    if (!target) {
      throw new CoverStudioError('DESIGN_NOT_FOUND', 'Cover design not found', 404);
    }
    const now = new Date().toISOString();
    for (const d of list) {
      d.isActive = d.id === designId;
      d.updatedAt = now;
    }
    return target;
  }

  public duplicateDesign(
    bookId: string,
    designId: string,
    actor: { id: string; role: string },
    newName?: string
  ): CoverDesignRecord {
    this.assertBookAccess(bookId, actor);
    const list = this.designsByBook.get(bookId) ?? [];
    const source = list.find((d) => d.id === designId);
    if (!source) {
      throw new CoverStudioError('DESIGN_NOT_FOUND', 'Cover design not found', 404);
    }
    const now = new Date().toISOString();
    const copy: CoverDesignRecord = {
      ...source,
      id: crypto.randomUUID(),
      name: newName?.trim() || `${source.name} (Copy)`,
      isActive: false,
      layers: source.layers.map((l) => ({ ...l })),
      focalPoint: { ...source.focalPoint },
      geometry: { ...source.geometry },
      createdAt: now,
      updatedAt: now,
    };
    list.push(copy);
    this.designsByBook.set(bookId, list);
    return copy;
  }

  public deleteDesign(
    bookId: string,
    designId: string,
    actor: { id: string; role: string }
  ): boolean {
    this.assertBookAccess(bookId, actor);
    const list = this.designsByBook.get(bookId) ?? [];
    const idx = list.findIndex((d) => d.id === designId);
    if (idx === -1) return false;
    const [removed] = list.splice(idx, 1);
    if (removed.isActive && list.length > 0) {
      list[0].isActive = true;
    }
    this.designsByBook.set(bookId, list);
    return true;
  }

  public renderOutputs(
    bookId: string,
    designId: string,
    actor: { id: string; role: string }
  ): CoverRenderOutput {
    const design = this.getDesign(bookId, designId, actor);
    if (!design) {
      throw new CoverStudioError('DESIGN_NOT_FOUND', 'Cover design not found', 404);
    }
    const dpiReport = this.computeDpiReport(bookId, design);
    const pdfBuf = renderCoverWrapPdf(design);
    return {
      designId: design.id,
      bookId: design.bookId,
      ebookCover: {
        widthPx: 1600,
        heightPx: 2560,
        format: 'svg',
        content: renderCoverSvg(design, 1600, 2560),
      },
      catalogueThumbnail: {
        widthPx: 400,
        heightPx: 640,
        format: 'svg',
        content: renderCoverSvg(design, 400, 640),
      },
      printWrap: {
        widthMm: design.geometry.fullWrapWidthMm,
        heightMm: design.geometry.fullWrapHeightMm,
        spineWidthMm: design.geometry.spineWidthMm,
        bleedMm: design.geometry.bleedMm,
        dpiPassed: dpiReport.passed,
        format: 'pdf',
        pdfBase64: pdfBuf.toString('base64'),
      },
      renderedAt: new Date().toISOString(),
    };
  }

  public clear(): void {
    this.designsByBook.clear();
    this.assetsByBook.clear();
    this.bookOwners.clear();
    this.assetBytes.clear();
  }
}

const g_coverStudio = globalThis as unknown as { __waimsCoverStudioStore?: CoverStudioStore };
export const defaultCoverStudioStore: CoverStudioStore =
  (g_coverStudio.__waimsCoverStudioStore ??= new CoverStudioStore());
