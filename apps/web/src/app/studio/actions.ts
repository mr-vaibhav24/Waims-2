'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultEditorialDeskEngine, defaultEditorialStore } from '@waims/db';
import { sanitizeHtml } from '@waims/types';
import { z } from 'zod';
import { getStudioAccess } from '../../components/studio/guard';

/* Publish flow, final step: send the manuscript to editorial review (P2-T13 workflow). */
export interface SubmitState { ok: boolean; message: string; submissionId?: string }

const Body = z.object({
  draftId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  publicationType: z.enum(['book', 'chapter', 'article']),
  html: z.string().max(2_000_000),
});

export async function submitForReviewAction(_: SubmitState, form: FormData): Promise<SubmitState> {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const parsed = Body.safeParse({ draftId: form.get('draftId'), title: form.get('title'), publicationType: form.get('publicationType'), html: form.get('html') });
  if (!parsed.success) return { ok: false, message: 'Add a title and some text before submitting.' };
  // Sanitise with the shared allow-list, then derive plain text for the automated checks
  const html = sanitizeHtml(parsed.data.html);
  const text = html.replace(/<\/(p|h[1-6]|li|blockquote)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 20) return { ok: false, message: 'Your manuscript needs at least 20 characters of text.' };
  try {
    const sub = await defaultEditorialStore.createSubmission(
      { publicationId: parsed.data.draftId, publicationType: parsed.data.publicationType, title: parsed.data.title, contentText: text, contentJson: html },
      { id: a.user.id, name: a.user.name, role: a.user.role },
    );
    // Open a review ticket on the editorial desk: routed by work type and auto-assigned (P2-T21)
    try {
      await defaultEditorialDeskEngine.createTicket(
        { submissionId: sub.id, publicationId: parsed.data.draftId, title: parsed.data.title, workType: parsed.data.publicationType, language: 'en' },
        { id: a.user.id, name: a.user.name },
      );
    } catch { /* the submission stands; the desk can pick it up later */ }
    revalidatePath('/studio');
    revalidatePath('/studio/submissions');
    return { ok: true, message: 'Submitted for review.', submissionId: sub.id };
  } catch {
    return { ok: false, message: 'Submission failed. Please try again.' };
  }
}
