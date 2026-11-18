import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, ReassignTicketSchema } from '@waims/types';
import { defaultEditorialDeskEngine, EditorialDeskError } from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'editorial-desk-reassign' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.reassign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = ReassignTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Reassignment requires a valid target editor and reason' },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  try {
    const ticket = await defaultEditorialDeskEngine.reassignTicket(id, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ ticket });
  } catch (err) {
    if (err instanceof EditorialDeskError) {
      return NextResponse.json(
        { error: 'Ticket reassignment failed', code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: 'Failed to reassign ticket' }, { status: 500 });
  }
}
