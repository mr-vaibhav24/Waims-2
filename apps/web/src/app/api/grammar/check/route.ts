import { NextRequest, NextResponse } from 'next/server';
import { CheckTextRequestSchema, CheckTextResponseSchema, checkRateLimit } from '@waims/types';
import { GrammarService } from '@waims/db';
import { requireUser, workerFetch } from '../../../../lib/api-auth';

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'grammar-check' });
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: 'Too many checks. Please slow down.' }, {
      status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) }
    });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = CheckTextRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.flatten() }, { status: 400 });
  }

  // The user's saved ignore list is applied on both paths.
  const ignoredWords = [...new Set([...parsed.data.ignoredWords, ...GrammarService.getIgnoredWords(auth.user.id)])].slice(0, 500);

  try {
    const workerRes = await workerFetch('/grammar/check', { ...parsed.data, ignoredWords });
    if (workerRes.ok) {
      const data = CheckTextResponseSchema.safeParse(await workerRes.json());
      if (data.success) return NextResponse.json({ success: true, data: data.data });
    }
  } catch {
    // Worker unreachable: fall back to the in-process rules below.
  }

  try {
    const result = GrammarService.checkText({ ...parsed.data, ignoredWords }, auth.user.id);
    return NextResponse.json({ success: true, data: result });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to check grammar' }, { status: 500 });
  }
}
