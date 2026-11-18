import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, CreateEditSuggestionSchema } from '@waims/types';
import { defaultEditLogStore, EditLogError } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: ticketId } = await context.params;
  try {
    const suggestions = defaultEditLogStore.listSuggestions(ticketId, {
      id: auth.user.id,
      name: auth.user.name,
      role: auth.user.role,
    });
    return NextResponse.json({ suggestions });
  } catch (err) {
    if (err instanceof EditLogError) {
      return NextResponse.json({ error: 'Review ticket not found', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load suggestions' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'edit-log-suggest' });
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

  const parsed = CreateEditSuggestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid suggestion payload' }, { status: 400 });
  }

  const { id: ticketId } = await context.params;
  try {
    const suggestion = await defaultEditLogStore.createSuggestion(ticketId, parsed.data, {
      id: auth.user.id,
      name: auth.user.name,
      role: auth.user.role,
    });
    return NextResponse.json({ suggestion }, { status: 201 });
  } catch (err) {
    if (err instanceof EditLogError) {
      return NextResponse.json({ error: 'Suggestion rejected', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to create suggestion' }, { status: 500 });
  }
}
