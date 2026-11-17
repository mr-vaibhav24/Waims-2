import { NextRequest, NextResponse } from 'next/server';
import { defaultPaginationEngine } from '@waims/db';
import { RenderRequestSchema, checkRateLimit } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'pagination-render' });
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many render requests' }, { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } });
  }
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  // TODO(P2-T13): check the user owns or edits this book once books are stored.

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const { id } = await params;
  const validated = RenderRequestSchema.safeParse({ ...body, bookId: id });
  if (!validated.success) {
    return NextResponse.json({ error: 'Invalid render request', details: validated.error.flatten() }, { status: 400 });
  }

  try {
    return NextResponse.json(await defaultPaginationEngine.renderBook(validated.data));
  } catch {
    return NextResponse.json({ error: 'Pagination rendering failed' }, { status: 500 });
  }
}
