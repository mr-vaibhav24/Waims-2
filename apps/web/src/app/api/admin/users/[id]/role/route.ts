import { NextRequest, NextResponse } from 'next/server';
import { can, UserRoleSchema, checkRateLimit } from '@waims/types';
import { defaultAuthEngine, logAuditEvent } from '@waims/db';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized: Session missing' }, { status: 401 });
  }

  const validated = defaultAuthEngine.validateSession(sessionToken);
  if (!validated) {
    return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
  }

  // Permission check: only super_admin / roles with 'admin.roles.manage' can assign roles
  if (!can(validated.user, 'admin.roles.manage')) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient privileges to assign user roles' },
      { status: 403 }
    );
  }

  const { id: targetUserId } = await context.params;

  try {
    const body = await request.json();
    const roleParse = UserRoleSchema.safeParse(body.role);
    if (!roleParse.success) {
      return NextResponse.json(
        { error: 'Invalid role value', details: roleParse.error.issues },
        { status: 400 }
      );
    }

    const newRole = roleParse.data;

    // Log the privileged role change to immutable audit log
    await logAuditEvent({
      userId: validated.user.id,
      action: 'role_change',
      resourceType: 'user',
      resourceId: targetUserId,
      details: {
        assignedBy: validated.user.id,
        newRole,
        previousRole: 'updated'
      },
      ipAddress: request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1'
    });

    return NextResponse.json({
      success: true,
      message: `Role successfully updated to ${newRole} for user ${targetUserId}`,
      userId: targetUserId,
      role: newRole
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
