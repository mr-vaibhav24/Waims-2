import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  SaveStudioDraftRequestSchema,
  STUDIO_DRAFT_MAX_BYTES,
} from '@waims/types';
import { defaultStudioDraftStore, StudioDraftError } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'studio-drafts-list' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const drafts = defaultStudioDraftStore.listByOwner(auth.user.id);
  return NextResponse.json({ drafts });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'studio-drafts-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, 'utf8') > STUDIO_DRAFT_MAX_BYTES) {
    return NextResponse.json({ error: 'Draft exceeds the 2 MB size limit' }, { status: 413 });
  }

  let body: Record<string, unknown> = {};
  if (rawText.trim().length > 0) {
    try {
      body = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
  }

  if (Object.keys(body).length === 0) {
    const created = defaultStudioDraftStore.createForOwner(auth.user.id);
    return NextResponse.json({ draft: created }, { status: 201 });
  }

  const parsed = SaveStudioDraftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid draft payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const created = defaultStudioDraftStore.createForOwner(auth.user.id, parsed.data);
    return NextResponse.json({ draft: created }, { status: 201 });
  } catch (err) {
    if (err instanceof StudioDraftError) {
      return NextResponse.json({ error: err.code === 'TOO_LARGE' ? 'Draft exceeds the 2 MB size limit' : 'Unable to create draft', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to create draft' }, { status: 500 });
  }
}
