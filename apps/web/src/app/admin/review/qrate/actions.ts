'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultQrateStore } from '@waims/db';
import { can, QrateDimensionKeySchema, type UserRole } from '@waims/types';
import { z } from 'zod';
import { getPanelAccess } from '../../../../components/panel/guard';

/* Confirms a Qrate assessment with per-dimension overrides. Assessor permission is re-checked here. */
export interface QrateState { ok: boolean; message: string }

const Override = z.object({
  dimension: QrateDimensionKeySchema,
  overrideScore: z.number().min(0).max(100).optional(),
  isNa: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function confirmQrateAction(_: QrateState, form: FormData): Promise<QrateState> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  const user = { id: access.user.id, role: access.user.role as UserRole };
  if (!can(user, 'qrate.assess')) return { ok: false, message: 'Only Qrate assessors can confirm.' };

  const id = z.string().uuid().safeParse(form.get('assessmentId'));
  if (!id.success) return { ok: false, message: 'Unknown assessment.' };
  const card = defaultQrateStore.getAssessment(id.data);
  if (!card || card.status === 'confirmed' || card.status === 'finalized') return { ok: false, message: 'This assessment is already confirmed.' };

  const overrides = [];
  for (const d of card.dimensions) {
    const raw = form.get(`score:${d.dimension}`);
    const parsed = Override.safeParse({
      dimension: d.dimension,
      overrideScore: raw === null || raw === '' ? undefined : Number(raw),
      isNa: form.get(`na:${d.dimension}`) === 'on',
      notes: String(form.get(`notes:${d.dimension}`) ?? '') || undefined,
    });
    if (!parsed.success) return { ok: false, message: 'Scores must be between 0 and 100.' };
    overrides.push(parsed.data);
  }
  try {
    defaultQrateStore.confirmAssessment(id.data, user.id, access.user.name, overrides);
  } catch (e) {
    // The store's only expected error is the notes rule; show a fixed message, never the raw error.
    const notes = e instanceof Error && e.message.includes('notes');
    return { ok: false, message: notes ? 'Add a note (10+ characters) for every score you change by more than 5 points.' : 'The assessment could not be confirmed.' };
  }
  revalidatePath('/admin/review/qrate');
  revalidatePath(`/admin/review/qrate/${id.data}`);
  return { ok: true, message: 'Assessment confirmed.' };
}
