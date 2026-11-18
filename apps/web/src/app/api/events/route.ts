import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, CreatePublicEventSchema } from '@waims/types';
import { defaultAuthEngine, defaultPublicEventStore, SchedulingStoreError } from '@waims/db';
import { requireUser } from '../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'events-list' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const includeAll = req.nextUrl.searchParams.get('all') === '1';
  if (includeAll) {
    const token = req.cookies.get('waims_session')?.value;
    const session = token ? defaultAuthEngine.validateSession(token) : null;
    const isStaff =
      session?.user.role === 'admin' || session?.user.role === 'super_admin';
    if (isStaff) {
      return NextResponse.json({ events: defaultPublicEventStore.listAllForStaff() });
    }
  }

  return NextResponse.json({ events: defaultPublicEventStore.listPublicUpcoming() });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'events-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Staff privileges required' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreatePublicEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid event payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const event = defaultPublicEventStore.create(parsed.data, auth.user.id);
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: err.code === 'SLUG_EXISTS' ? 'Event slug already exists' : 'Invalid event schedule', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to create event' }, { status: 500 });
  }
}
