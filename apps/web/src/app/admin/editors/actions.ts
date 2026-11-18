'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultAuthEngine, defaultEditorProfileStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { z } from 'zod';
import { getPanelAccess } from '../../../components/panel/guard';

/*
 * Editor team actions (P2-T22b over the P2-T22 store). Same rules as the API:
 * adding an editor or changing a tier needs admin.roles.manage; other profile edits need
 * editorial.profile.manage; the last senior editor is protected by the store; all changes audited.
 */
export interface EdState { ok: boolean; message: string }

async function actor() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const u = { id: a.user.id, role: a.user.role as UserRole };
  return { u, canRoles: can(u, 'admin.roles.manage'), canProfiles: can(u, 'editorial.profile.manage') || can(u, 'admin.roles.manage') };
}
const list = (v: FormDataEntryValue | null) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const codeOf = (e: unknown) => (e as { code?: string })?.code;
const msgFor = (e: unknown) => (codeOf(e) === 'LAST_SENIOR_EDITOR' ? 'At least one senior editor must remain.' : codeOf(e) === 'EDITOR_NOT_FOUND' ? 'Editor not found.' : 'Could not save. Check the values and try again.');

export async function addEditorAction(_: EdState, form: FormData): Promise<EdState> {
  const { u, canRoles } = await actor();
  if (!canRoles) return { ok: false, message: 'Only a Super Admin can add editors.' };
  const userId = z.string().min(1).max(100).safeParse(form.get('userId'));
  if (!userId.success) return { ok: false, message: 'Choose a person.' };
  const account = defaultAuthEngine.listUsers({ page: 1, pageSize: 1000 }).items.find((x) => x.id === userId.data);
  if (!account) return { ok: false, message: 'Account not found.' };
  if (defaultEditorProfileStore.getEditor(account.id)) return { ok: false, message: `${account.name} is already an editor.` };
  try {
    await defaultEditorProfileStore.upsertProfile({
      userId: account.id, displayName: account.name, email: account.email,
      tier: form.get('tier') === 'senior' ? 'senior' : 'junior',
      languages: list(form.get('languages')).length ? list(form.get('languages')) : ['en'],
      streams: list(form.get('streams')),
      weeklyCapacityPoints: Number(form.get('capacity')) || 20,
    }, u.id);
  } catch (e) { return { ok: false, message: msgFor(e) }; }
  revalidatePath('/admin/editors');
  return { ok: true, message: `${account.name} added to the editor team.` };
}

export async function updateEditorAction(_: EdState, form: FormData): Promise<EdState> {
  const { u, canRoles, canProfiles } = await actor();
  const userId = String(form.get('userId') ?? '');
  const existing = defaultEditorProfileStore.getEditor(userId);
  if (!existing) return { ok: false, message: 'Editor not found.' };
  const self = userId === u.id;
  if (!canProfiles && !self) return { ok: false, message: 'You cannot edit this profile.' };
  const tier: 'junior' | 'senior' = form.get('tier') === 'senior' ? 'senior' : 'junior';
  if (tier !== existing.tier && !canRoles) return { ok: false, message: 'Only a Super Admin can change the tier.' };
  const leave = String(form.get('leaveUntil') ?? '');
  const status = (['available', 'busy', 'on_leave'] as const).find((s) => s === form.get('status')) ?? existing.status;
  const patch = canProfiles
    ? { tier, languages: list(form.get('languages')), streams: list(form.get('streams')), weeklyCapacityPoints: Number(form.get('capacity')) || existing.weeklyCapacityPoints, status, leaveUntil: leave ? new Date(`${leave}T23:59:00+05:30`).toISOString() : null }
    : { status, leaveUntil: leave ? new Date(`${leave}T23:59:00+05:30`).toISOString() : null }; // editors: own availability only
  try {
    await defaultEditorProfileStore.patchProfile(userId, patch, u.id);
  } catch (e) { return { ok: false, message: msgFor(e) }; }
  revalidatePath('/admin/editors'); revalidatePath(`/admin/editors/${userId}`);
  return { ok: true, message: 'Saved.' };
}

export async function setClientAction(_: EdState, form: FormData): Promise<EdState> {
  const { u, canProfiles } = await actor();
  if (!canProfiles) return { ok: false, message: 'You cannot assign dedicated editors.' };
  const name = String(form.get('clientName') ?? '').trim();
  const clientId = String(form.get('clientId') ?? '').trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  if (!clientId || name.length < 2) return { ok: false, message: 'Add the client name.' };
  try {
    await defaultEditorProfileStore.setDedicatedClient(clientId, {
      clientName: name, clientType: form.get('clientType') === 'enterprise' ? 'enterprise' : 'institution',
      primaryEditorId: String(form.get('primaryEditorId') ?? ''), backupEditorId: String(form.get('backupEditorId') ?? '') || null,
    }, u.id);
  } catch (e) { return { ok: false, message: codeOf(e) === 'EDITOR_NOT_FOUND' ? 'Choose a primary editor.' : 'Could not save the assignment.' }; }
  revalidatePath('/admin/editors');
  return { ok: true, message: `${name} now has a dedicated editor.` };
}

export async function removeClientAction(_: EdState, form: FormData): Promise<EdState> {
  const { u, canProfiles } = await actor();
  if (!canProfiles) return { ok: false, message: 'You cannot change dedicated editors.' };
  try { await defaultEditorProfileStore.removeDedicatedClient(String(form.get('clientId') ?? ''), u.id); } catch { return { ok: false, message: 'Could not remove.' }; }
  revalidatePath('/admin/editors');
  return { ok: true, message: 'Removed.' };
}
