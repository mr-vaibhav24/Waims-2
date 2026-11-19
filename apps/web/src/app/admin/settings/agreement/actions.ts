'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultPublishingAgreementStore } from '@waims/db';
import { can, PublishNewAgreementSchema, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../../components/panel/guard';

/* Publishing agreement versions (P2-T29): super admin publishes a new version; authors accept the active one. */
export interface AgState { ok: boolean; message: string }

export async function publishAgreementAction(_: AgState, form: FormData): Promise<AgState> {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const u = { id: a.user.id, role: a.user.role as UserRole };
  if (!can(u, 'admin.settings.manage')) return { ok: false, message: 'Only a super admin can change the agreement.' };
  const body = PublishNewAgreementSchema.safeParse({
    version: String(form.get('version') ?? '').trim(),
    title: String(form.get('title') ?? '').trim(),
    plainSummary: String(form.get('summary') ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
    bodyMarkdown: String(form.get('body') ?? '').trim(),
    legalStatus: form.get('legal') === 'on' ? 'legal_approved' : 'placeholder_not_for_production',
  });
  if (!body.success) return { ok: false, message: 'Check the fields: version (e.g. 1.0.0), title, 1–12 summary lines, full text of 50+ characters.' };
  try {
    await defaultPublishingAgreementStore.publishAgreementVersion(body.data, u.id);
  } catch (e) {
    return { ok: false, message: (e as { code?: string }).code === 'VERSION_EXISTS' ? 'That version number already exists. Use a new one.' : 'Could not publish the agreement.' };
  }
  revalidatePath('/admin/settings/agreement');
  return { ok: true, message: `Version ${body.data.version} is now active. Authors accept it before paying.` };
}
