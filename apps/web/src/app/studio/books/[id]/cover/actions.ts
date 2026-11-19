'use server';

import { redirect } from 'next/navigation';
import { defaultCoverStudioStore } from '@waims/db';
import type { CoverAssetRecord, CoverDesignRecord, CoverLayer, UpdateCoverDesignInput } from '@waims/types';
import { getStudioAccess } from '../../../../../components/studio/guard';

/*
 * P2-T25 Cover Studio over the P2-T25b store: designs per book (owner only), image upload with
 * DPI check, print geometry (spine width from pages + paper), print-wrap PDF. Generic errors only.
 */
async function me() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, role: String(a.user.role) };
}
const okId = (s: string) => /^[A-Za-z0-9_-]{1,80}$/.test(s);
export interface Workspace { designs: CoverDesignRecord[]; activeDesignId: string | null; assets: CoverAssetRecord[] }

export async function loadCoversAction(bookId: string): Promise<Workspace | null> {
  const u = await me();
  if (!okId(bookId)) return null;
  try { return defaultCoverStudioStore.listDesigns(bookId, u); } catch { return null; }
}

export async function createDesignAction(bookId: string, name: string, templateId: string, layers: CoverLayer[]): Promise<CoverDesignRecord | null> {
  const u = await me();
  if (!okId(bookId)) return null;
  try { return defaultCoverStudioStore.createDesign(bookId, { name: name.slice(0, 120) || 'Cover', templateId, layers }, u); } catch { return null; }
}

export async function updateDesignAction(bookId: string, designId: string, patch: UpdateCoverDesignInput): Promise<CoverDesignRecord | null> {
  const u = await me();
  if (!okId(bookId) || !okId(designId)) return null;
  try { return defaultCoverStudioStore.updateDesign(bookId, designId, patch, u); } catch { return null; }
}

export async function activateDesignAction(bookId: string, designId: string): Promise<boolean> {
  const u = await me();
  if (!okId(bookId) || !okId(designId)) return false;
  try { return !!defaultCoverStudioStore.activateDesign(bookId, designId, u); } catch { return false; }
}

export async function duplicateDesignAction(bookId: string, designId: string): Promise<CoverDesignRecord | null> {
  const u = await me();
  if (!okId(bookId) || !okId(designId)) return null;
  try { return defaultCoverStudioStore.duplicateDesign(bookId, designId, u); } catch { return null; }
}

export async function deleteDesignAction(bookId: string, designId: string): Promise<boolean> {
  const u = await me();
  if (!okId(bookId) || !okId(designId)) return false;
  try { return defaultCoverStudioStore.deleteDesign(bookId, designId, u); } catch { return false; }
}

/** Registers the uploaded image (magic bytes, size, real pixel size → effective DPI at print size). */
export async function uploadCoverImageAction(bookId: string, filename: string, contentBase64: string, widthPx: number, heightPx: number, targetWidthMm: number, targetHeightMm: number): Promise<{ ok: true; asset: CoverAssetRecord } | { ok: false; error: string }> {
  const u = await me();
  if (!okId(bookId)) return { ok: false, error: 'Not found.' };
  if (contentBase64.length > 28 * 1024 * 1024) return { ok: false, error: 'The image must be smaller than 20 MB.' };
  try {
    const asset = defaultCoverStudioStore.uploadAsset(bookId, { filename: filename.slice(0, 200), contentBase64, widthPx, heightPx, targetWidthMm, targetHeightMm }, u);
    return { ok: true, asset };
  } catch (e) {
    const code = (e as { code?: string }).code;
    return { ok: false, error: code === 'FILE_TOO_LARGE' ? 'The image must be smaller than 20 MB.' : code === 'UNSUPPORTED_IMAGE_TYPE' ? 'Use a JPG, PNG or WebP image.' : 'Upload failed. Please try again.' };
  }
}

export async function printPdfAction(bookId: string, designId: string): Promise<{ pdfBase64: string; widthMm: number; heightMm: number; spineWidthMm: number; dpiPassed: boolean } | null> {
  const u = await me();
  if (!okId(bookId) || !okId(designId)) return null;
  try { const r = defaultCoverStudioStore.renderOutputs(bookId, designId, u); return { ...r.printWrap }; } catch { return null; }
}

/** Certificate seal (when this book has an active acceptance certificate) and ISBN barcode (when an ISBN exists). */
export async function coverExtrasAction(bookId: string): Promise<{ seal: string | null; barcode: string | null; isbn: string | null }> {
  const u = await me();
  if (!okId(bookId)) return { seal: null, barcode: null, isbn: null };
  const { defaultAcceptanceCertificateStore, defaultDownloadsPrintStore, renderAcceptanceShareCards, generateIsbnBarcodeSvg } = await import('@waims/db');
  const cert = defaultAcceptanceCertificateStore.listForAuthor(u).find((c) => c.publicationId === bookId && c.status === 'active') ?? null;
  const isbn = cert?.isbn ?? defaultDownloadsPrintStore.getBook(bookId)?.isbn ?? null;
  const toUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  let barcode: string | null = null;
  if (isbn) { try { barcode = toUrl(generateIsbnBarcodeSvg({ isbn, width: 240, height: 140 })); } catch { barcode = null; } }
  return { seal: cert ? toUrl(renderAcceptanceShareCards(cert).coverSealSvg) : null, barcode, isbn };
}
