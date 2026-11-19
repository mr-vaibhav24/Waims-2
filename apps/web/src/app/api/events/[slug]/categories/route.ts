import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, CreateEventCategorySchema } from '@waims/types';
import { defaultAuthEngine, defaultPublicEventStore, SchedulingStoreError } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'events-categories-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { slug } = await context.params;
  const token = req.cookies.get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const isStaff = session?.user.role === 'admin' || session?.user.role === 'super_admin';
  const categories = defaultPublicEventStore.listCategories(slug, Boolean(isStaff));
  if (!categories) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  }
  return NextResponse.json({ categories });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateEventCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid category payload' }, { status: 400 });
  }

  const { slug } = await context.params;
  try {
    const category = defaultPublicEventStore.addCategory(slug, parsed.data);
    if (!category) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: 'Category conflict or invalid request', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to create event category' }, { status: 500 });
  }
}
