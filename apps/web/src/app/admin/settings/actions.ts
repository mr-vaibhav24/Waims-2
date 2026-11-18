'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultSiteSettingsStore } from '@waims/db';
import { can, UpdateSiteSettingsRequestSchema, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';

/* Save the announcement bar. admin.settings.manage only; link must be relative or http(s); audited by the store. */
export interface SettingsState { ok: boolean; message: string }

export async function saveSettingsAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  if (!can({ id: access.user.id, role: access.user.role as UserRole }, 'admin.settings.manage')) return { ok: false, message: 'You cannot change site settings.' };
  const href = String(form.get('href') ?? '').trim();
  const parsed = UpdateSiteSettingsRequestSchema.safeParse({
    announcementBar: { enabled: form.get('enabled') === 'on', text: String(form.get('text') ?? ''), href: href || null },
  });
  if (!parsed.success) return { ok: false, message: 'Check the text (max 240 characters) and the link (a page like /books or an https:// address).' };
  if (parsed.data.announcementBar.enabled && !parsed.data.announcementBar.text) return { ok: false, message: 'Add the text to show, or switch the bar off.' };
  const h = await headers();
  try {
    await defaultSiteSettingsStore.update(parsed.data, access.user.id, (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || undefined);
  } catch {
    return { ok: false, message: 'Settings could not be saved.' };
  }
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Saved. The website shows the new bar now.' };
}
