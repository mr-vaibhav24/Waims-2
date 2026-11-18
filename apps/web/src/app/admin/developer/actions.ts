'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultApiKeyManager } from '@waims/db';
import { ApiKeyEnvironmentSchema, ApiKeyScopeSchema, type UserRole } from '@waims/types';
import { z } from 'zod';
import { getPanelAccess } from '../../../components/panel/guard';

/*
 * Developer portal actions. The key manager enforces ownership and permissions; the plaintext key
 * is returned once to the creator and never stored or logged here.
 */
export interface KeyState { ok: boolean; message: string; plaintext?: string }

async function actor() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, role: a.user.role as UserRole };
}

export async function createKeyAction(_: KeyState, form: FormData): Promise<KeyState> {
  const user = await actor();
  const parsed = z.object({
    name: z.string().trim().min(3).max(80),
    scopes: z.array(ApiKeyScopeSchema).min(1),
    environment: ApiKeyEnvironmentSchema,
  }).safeParse({ name: form.get('name'), scopes: form.getAll('scopes'), environment: form.get('environment') || 'test' });
  if (!parsed.success) return { ok: false, message: 'Give the key a name (3+ characters) and pick at least one scope.' };
  try {
    const res = defaultApiKeyManager.createKey(user, { ...parsed.data, tier: 'free', expiresInDays: 365 });
    revalidatePath('/admin/developer');
    return { ok: true, message: 'Key created. Copy it now: it will not be shown again.', plaintext: res.plaintextKey };
  } catch {
    return { ok: false, message: 'You cannot create API keys with this account.' };
  }
}

export async function revokeKeyAction(_: KeyState, form: FormData): Promise<KeyState> {
  const user = await actor();
  const id = z.string().uuid().safeParse(form.get('keyId'));
  if (!id.success) return { ok: false, message: 'Unknown key.' };
  try {
    defaultApiKeyManager.revokeKey(user, id.data, 'Revoked in developer portal');
    revalidatePath('/admin/developer');
    return { ok: true, message: 'Key revoked.' };
  } catch {
    return { ok: false, message: 'The key could not be revoked.' };
  }
}
