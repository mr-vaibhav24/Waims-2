'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { defaultAuthEngine, logAuditEvent } from '@waims/db';
import { can, UserRoleSchema, type UserRole } from '@waims/types';
import { z } from 'zod';
import { getPanelAccess } from '../../../components/panel/guard';

/* Change a user's role. Same rules as PATCH /api/admin/users/[id]/role: admin.roles.manage,
   last super admin protected, audited. Generic messages only. */
export interface RoleState { ok: boolean; message: string }

export async function changeRoleAction(_: RoleState, form: FormData): Promise<RoleState> {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  const actor = { id: access.user.id, role: access.user.role as UserRole };
  if (!can(actor, 'admin.roles.manage')) return { ok: false, message: 'Only a Super Admin can change roles.' };

  const userId = z.string().min(1).max(100).safeParse(form.get('userId'));
  const role = UserRoleSchema.safeParse(form.get('role'));
  if (!userId.success || !role.success) return { ok: false, message: 'Choose a valid role.' };
  if (userId.data === actor.id) return { ok: false, message: 'You cannot change your own role.' };

  const outcome = defaultAuthEngine.updateUserRole(userId.data, role.data);
  if (!outcome.ok) return { ok: false, message: outcome.code === 'LAST_SUPER_ADMIN' ? 'At least one Super Admin must remain.' : 'User not found.' };

  const h = await headers();
  await logAuditEvent({
    userId: actor.id, action: 'role_change', resourceType: 'user', resourceId: userId.data,
    details: { assignedBy: actor.id, previousRole: outcome.previousRole, newRole: role.data, via: 'panel' },
    ipAddress: (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || undefined,
  });
  revalidatePath('/admin/users');
  return { ok: true, message: 'Role updated.' };
}
