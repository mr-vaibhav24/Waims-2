import { NextRequest, NextResponse } from 'next/server';
import { defaultIndividualBookService } from '@waims/db';
import { CreateIndividualBookRequestSchema, checkRateLimit, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'placement-individual' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateIndividualBookRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid individual book request', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const book = await defaultIndividualBookService.createIndividualBook(parsed.data, userContext);
    return NextResponse.json({ success: true, book }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create individual book placement' }, { status: 400 });
  }
}
