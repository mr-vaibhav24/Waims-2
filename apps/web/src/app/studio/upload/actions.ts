'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { defaultEditorialDeskEngine, defaultEditorialStore, defaultManuscriptUploadStore, defaultStudioDraftStore } from '@waims/db';
import type { ManuscriptUploadRecord } from '@waims/types';
import { workerFetch } from '../../../lib/api-auth';
import { getStudioAccess } from '../../../components/studio/guard';

/*
 * P2-T28b: upload an unpublished manuscript (.docx / PDF / .txt) → chapters → open in the editor or
 * send for review with the original-work declaration. Owner-only through the store; generic errors.
 */
export type UploadResult = { ok: true; manuscript: ManuscriptUploadRecord } | { ok: false; error: string };

async function me() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, name: a.user.name ?? 'Author', role: String(a.user.role) };
}

const MAX = 25 * 1024 * 1024;
const ERR: Record<string, string> = {
  FILE_SIZE_INVALID: 'The file must be smaller than 25 MB.',
  UNSUPPORTED_FILE: 'Upload a Word (.docx), PDF or plain-text file.',
  INVALID_FILE: 'This file could not be read. Check that it is a real .docx or PDF.',
  OCR_UNAVAILABLE: 'This looks like a scanned PDF and text recognition is offline right now. Try again later or upload a .docx.',
};

export async function uploadManuscriptAction(form: FormData): Promise<UploadResult> {
  const user = await me();
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Choose a file to upload.' };
  if (file.size > MAX) return { ok: false, error: ERR.FILE_SIZE_INVALID };
  const lang = String(form.get('language') ?? 'en');
  const title = String(form.get('title') ?? '').trim().slice(0, 240);
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const manuscript = await defaultManuscriptUploadStore.uploadManuscript(
      { filename: file.name.slice(0, 240), contentBase64: buf.toString('base64'), language: lang === 'hi' || lang === 'mixed' ? lang : 'en', title: title.length >= 2 ? title : undefined },
      { id: user.id, name: user.name },
      async (pdf, language) => {
        try {
          const r = await workerFetch('/importers/ocr-pdf', { contentBase64: pdf.toString('base64'), language });
          if (!r.ok) return null;
          const d = (await r.json()) as { text?: string };
          return typeof d.text === 'string' ? d.text : null;
        } catch { return null; }
      },
    );
    return { ok: true, manuscript };
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    return { ok: false, error: ERR[code] ?? (code.includes('MIME') || code.includes('TYPE') ? ERR.UNSUPPORTED_FILE : 'Upload failed. Please try again.') };
  }
}

/** Turn the imported chapters into a studio draft and open the editor. */
export async function openInEditorAction(id: string): Promise<{ ok: false; error: string } | never> {
  const user = await me();
  const m = /^[A-Za-z0-9_-]{1,80}$/.test(id) ? defaultManuscriptUploadStore.getForActor(id, user) : null;
  if (!m || m.chapters.length === 0) return { ok: false, error: 'This manuscript has no readable chapters yet.' };
  const draftId = randomUUID();
  try {
    defaultStudioDraftStore.upsertForOwner(draftId, user.id, {
      title: m.title, chapters: m.chapters.slice(0, 200).map((c) => ({ id: randomUUID(), title: c.title.slice(0, 200), html: c.html })),
      meta: { importedFrom: m.id, originalFilename: m.originalFilename },
    });
  } catch { return { ok: false, error: 'Could not open the editor. Please try again.' }; }
  revalidatePath('/studio/books');
  redirect(`/studio/books/${draftId}`);
}

/** Declaration + review request; also opens the editorial submission and desk ticket. */
export async function sendForReviewAction(id: string, declarationAccepted: boolean, workType: 'book' | 'article'): Promise<{ ok: boolean; error?: string; submissionId?: string }> {
  const user = await me();
  if (!declarationAccepted) return { ok: false, error: 'Please confirm the declaration first.' };
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return { ok: false, error: 'Not found.' };
  try {
    const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
    const m = await defaultManuscriptUploadStore.requestReview(id, { declarationAccepted: true }, { ...user, ipAddress: ip });
    const text = m.chapters.map((c) => `${c.title}\n${c.plainText}`).join('\n\n');
    const html = m.chapters.map((c) => `<h2>${c.title.replace(/</g, '&lt;')}</h2>${c.html}`).join('');
    const sub = await defaultEditorialStore.createSubmission({ publicationId: m.id, publicationType: workType, title: m.title, contentText: text, contentJson: html }, user);
    try { await defaultEditorialDeskEngine.createTicket({ submissionId: sub.id, publicationId: m.id, title: m.title, workType, language: m.language === 'hi' ? 'hi' : 'en' }, user); } catch { /* desk can pick it up */ }
    revalidatePath('/studio'); revalidatePath('/studio/submissions');
    return { ok: true, submissionId: sub.id };
  } catch (e) {
    const code = (e as { code?: string }).code;
    return { ok: false, error: code === 'EMPTY_MANUSCRIPT' ? 'This manuscript has no readable text yet.' : 'Could not send for review. Please try again.' };
  }
}
