'use server';

import { redirect } from 'next/navigation';
import { defaultDownloadsPrintStore, runPrintPreflight } from '@waims/db';
import type { GeneratePrintPdfRequest, PrintPreflightReport, PrintPreflightRequest } from '@waims/types';
import { getStudioAccess } from '../../../../../components/studio/guard';
import { registerDraft } from '../../../../../lib/downloads';

/* P2-T26b: reader download switch + print check + print-ready PDF for the author's own book. */
async function me() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, name: a.user.name ?? 'Author', role: String(a.user.role) };
}
const okId = (s: string) => /^[A-Za-z0-9_-]{1,80}$/.test(s);

export async function getDownloadStateAction(bookId: string): Promise<{ registered: boolean; allowDownload: boolean; isPaid: boolean }> {
  const u = await me();
  if (!okId(bookId) || !registerDraft(bookId, u)) return { registered: false, allowDownload: false, isPaid: false };
  const b = defaultDownloadsPrintStore.getBook(bookId);
  return { registered: true, allowDownload: !!b?.allowDownload, isPaid: !!b?.isPaid };
}

export async function setAllowDownloadAction(bookId: string, allow: boolean): Promise<boolean> {
  const u = await me();
  if (!okId(bookId) || !registerDraft(bookId, u)) return false;
  try { defaultDownloadsPrintStore.setAllowDownload(bookId, allow, u); return true; } catch { return false; }
}

export async function preflightAction(input: PrintPreflightRequest): Promise<PrintPreflightReport | null> {
  await me();
  try { return runPrintPreflight(input); } catch { return null; }
}

export async function generatePrintAction(bookId: string, input: GeneratePrintPdfRequest): Promise<{ ok: true; pdfBase64: string; passed: boolean } | { ok: false; error: string }> {
  const u = await me();
  if (!okId(bookId) || !registerDraft(bookId, u)) return { ok: false, error: 'Book not found.' };
  try {
    const r = await defaultDownloadsPrintStore.generatePrintPackage(bookId, input, u);
    return { ok: true, pdfBase64: r.pdfBase64, passed: r.preflight.passed };
  } catch (e) {
    const code = (e as { code?: string }).code;
    return { ok: false, error: code === 'PREFLIGHT_FAILED' ? 'Fix the errors first, or confirm you want to print anyway with a reason.' : 'Could not create the print file.' };
  }
}
