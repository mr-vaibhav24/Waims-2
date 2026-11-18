'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultEditorialStore } from '@waims/db';
import { can, MakeDecisionRequestSchema, type UserRole } from '@waims/types';
import { z } from 'zod';
import { getPanelAccess } from '../../../components/panel/guard';

/*
 * Editorial review server actions (P2-T13 UI). Every action re-checks the signed-in user and the
 * same store rules as the API (deny by default). Errors return generic messages only.
 */
export interface ActionState { ok: boolean; message: string }

async function staff() {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  const u = access.user;
  return { id: u.id, name: u.name, role: u.role as UserRole };
}

const Id = z.string().uuid();

export async function addCommentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await staff();
  const id = Id.safeParse(form.get('submissionId'));
  const text = z.string().trim().min(3).max(4000).safeParse(form.get('commentText'));
  const rec = z.enum(['accept', 'minor_revision', 'major_revision', 'reject', 'neutral']).safeParse(form.get('recommendation') || 'neutral');
  if (!id.success || !text.success || !rec.success) return { ok: false, message: 'Write a comment of at least 3 characters.' };
  const sub = defaultEditorialStore.getSubmission(id.data);
  if (!sub || !defaultEditorialStore.canReview(sub, user)) return { ok: false, message: 'You cannot comment on this submission.' };
  try {
    await defaultEditorialStore.addComment(id.data, { commentText: text.data, recommendation: rec.data, authorVisible: form.get('authorVisible') !== 'off' } as never, user);
  } catch {
    return { ok: false, message: 'The comment could not be saved.' };
  }
  revalidatePath(`/admin/review/${id.data}`);
  return { ok: true, message: 'Comment added.' };
}

export async function decideAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await staff();
  const id = Id.safeParse(form.get('submissionId'));
  const body = MakeDecisionRequestSchema.safeParse({ decision: form.get('decision'), rationale: String(form.get('rationale') ?? '').trim() });
  if (!id.success || !body.success) return { ok: false, message: 'Choose a decision and write a reason (10+ characters).' };
  if (!can(user, 'submission.review.any')) return { ok: false, message: 'Only editors can record a decision.' };
  try {
    await defaultEditorialStore.makeDecision(id.data, user, body.data.decision, body.data.rationale);
  } catch {
    return { ok: false, message: 'The decision could not be saved.' };
  }
  revalidatePath('/admin/review');
  revalidatePath(`/admin/review/${id.data}`);
  return { ok: true, message: 'Decision recorded.' };
}

export async function assignToMeAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await staff();
  const id = Id.safeParse(form.get('submissionId'));
  if (!id.success) return { ok: false, message: 'Unknown submission.' };
  if (!can(user, 'submission.review.any')) return { ok: false, message: 'Only editors can assign reviewers.' };
  try {
    await defaultEditorialStore.assignReviewer(id.data, user, user);
  } catch {
    return { ok: false, message: 'Could not assign the submission.' };
  }
  revalidatePath('/admin/review');
  revalidatePath(`/admin/review/${id.data}`);
  return { ok: true, message: 'Assigned to you.' };
}
