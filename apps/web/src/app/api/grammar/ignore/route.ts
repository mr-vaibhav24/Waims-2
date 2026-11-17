import { NextRequest, NextResponse } from 'next/server';
import { IgnoreWordRequestSchema, checkRateLimit } from '@waims/types';
import { GrammarService } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'grammar-ignore' });
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
  }

  // QC fix: the user always comes from the session, never from the request body.
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = IgnoreWordRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'word must be 1–64 characters' }, { status: 400 });
  }

  const added = GrammarService.ignoreWord(auth.user.id, parsed.data.word);
  if (!added) {
    return NextResponse.json({ success: false, error: 'Ignore list is full' }, { status: 409 });
  }
  return NextResponse.json({ success: true });
}
