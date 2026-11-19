import { NextRequest, NextResponse } from 'next/server';
import { defaultDataPrincipalRightsEngine, logAuditEvent } from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';
import { z } from 'zod';

const UpdateStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'fulfilled', 'rejected']),
  notes: z.string().max(2000).optional(),
});

/**
 * POST /api/admin/dpdp/requests/[id]/status
 * Update status of a DPDP rights request (staff only).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: staff access required' }, { status: 403 });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = UpdateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid status update', details: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = defaultDataPrincipalRightsEngine.updateRequestStatus(
      id,
      parsed.data.status,
      parsed.data.notes
    );

    logAuditEvent({
      userId: auth.user.id,
      action: 'site_settings_updated' as any,
      resourceType: 'dpdp_request',
      resourceId: id,
      details: { newStatus: parsed.data.status, notes: parsed.data.notes },
    });

    return NextResponse.json({ ok: true, request: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Request not found' },
      { status: 404 }
    );
  }
}
