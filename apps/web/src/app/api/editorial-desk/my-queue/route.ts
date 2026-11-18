import { NextRequest, NextResponse } from 'next/server';
import { isEditorialReviewerRole } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff && !isEditorialReviewerRole(auth.user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const tickets = defaultEditorialDeskEngine.getMyQueue(auth.user.id);
  const nowMs = Date.now();
  return NextResponse.json({
    tickets: tickets.map((t) => ({
      ...t,
      isOverdue: Boolean(t.dueAt && Date.parse(t.dueAt) < nowMs),
    })),
  });
}
