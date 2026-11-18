import { NextRequest, NextResponse } from 'next/server';
import { BulkDecideSuggestionsSchema, checkRateLimit } from '@waims/types';
import { defaultEditLogStore, EditLogError } from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'edit-log-decide-all' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = BulkDecideSuggestionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid bulk decision payload' }, { status: 400 });
  }

  const { id: ticketId } = await context.params;
  try {
    const result = await defaultEditLogStore.decideAllSuggestions(ticketId, parsed.data, {
      id: auth.user.id,
      name: auth.user.name,
      role: auth.user.role,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof EditLogError) {
      return NextResponse.json({ error: 'Bulk decision failed', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to decide suggestions' }, { status: 500 });
  }
}
