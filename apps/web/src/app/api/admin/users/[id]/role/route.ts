import { NextRequest, NextResponse } from 'next/server';
import { can, UserRoleSchema, checkRateLimit, clientIp } from '@waims/types';
import { defaultAuthEngine, logAuditEvent } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'admin-role-change' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  // Permission check: only roles with 'admin.roles.manage' (super_admin) can change roles
  if (!can(auth.user, 'admin.roles.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient privileges to assign user roles' },
      { status: 403 }
    );
  }

  const { id: targetUserId } = await context.params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const roleParse = UserRoleSchema.safeParse(body.role);
  if (!roleParse.success) {
    return NextResponse.json(
      { error: 'Invalid role value', details: roleParse.error.issues },
      { status: 400 }
    );
  }

  const newRole = roleParse.data;
  const outcome = defaultAuthEngine.updateUserRole(targetUserId, newRole);
  if (!outcome.ok) {
    if (outcome.code === 'LAST_SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Cannot demote the last remaining super_admin', code: 'LAST_SUPER_ADMIN' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  await logAuditEvent({
    userId: auth.user.id,
    action: 'role_change',
    resourceType: 'user',
    resourceId: targetUserId,
    details: {
      assignedBy: auth.user.id,
      previousRole: outcome.previousRole,
      newRole,
    },
    ipAddress: clientIp(request),
  });

  return NextResponse.json({
    success: true,
    user: outcome.user,
    userId: targetUserId,
    previousRole: outcome.previousRole,
    role: newRole,
  });
}
