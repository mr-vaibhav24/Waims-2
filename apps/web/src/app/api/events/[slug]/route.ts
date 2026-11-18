import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, UpdatePublicEventSchema } from '@waims/types';
import { defaultAuthEngine, defaultPublicEventStore, SchedulingStoreError } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'events-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { slug } = await params;
  const token = req.cookies.get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const isStaff = session?.user.role === 'admin' || session?.user.role === 'super_admin';

  const event = defaultPublicEventStore.getBySlug(slug, Boolean(isStaff));
  if (!event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  }

  return NextResponse.json({ event });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'events-patch' });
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

  const parsed = UpdatePublicEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid event update payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { slug } = await params;
  try {
    const updated = defaultPublicEventStore.updateBySlug(slug, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    return NextResponse.json({ event: updated });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: 'Invalid event schedule', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to update event' }, { status: 500 });
  }
}
