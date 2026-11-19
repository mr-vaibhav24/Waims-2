import { NextRequest, NextResponse } from 'next/server';
import { defaultPublicEventStore, SchedulingStoreError } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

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

  const { slug } = await context.params;
  try {
    const event = defaultPublicEventStore.publishBySlug(slug);
    if (!event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    return NextResponse.json({ event });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: 'Cannot publish closed event', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to publish event' }, { status: 500 });
  }
}
