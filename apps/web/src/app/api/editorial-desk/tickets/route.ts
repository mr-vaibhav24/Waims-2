import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, CreateReviewTicketSchema } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const tickets = defaultEditorialDeskEngine.listTicketsForActor({
    id: auth.user.id,
    role: auth.user.role,
  });
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'editorial-desk-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'submission.create') && !can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateReviewTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid editorial ticket payload' }, { status: 400 });
  }

  const ticket = await defaultEditorialDeskEngine.createTicket(parsed.data, {
    id: auth.user.id,
    name: auth.user.name,
  });
  return NextResponse.json({ ticket }, { status: 201 });
}
