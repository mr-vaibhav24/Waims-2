import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  SaveStudioDraftRequestSchema,
  STUDIO_DRAFT_MAX_BYTES,
} from '@waims/types';
import { defaultStudioDraftStore, StudioDraftError } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'studio-draft-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await params;
  const draft = defaultStudioDraftStore.getForOwner(id, auth.user.id);
  if (!draft) {
    return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
  }

  return NextResponse.json({ draft });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'studio-draft-put' });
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

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = SaveStudioDraftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid draft payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id } = await params;
  try {
    const draft = defaultStudioDraftStore.upsertForOwner(id, auth.user.id, parsed.data);
    return NextResponse.json({ draft });
  } catch (err) {
    if (err instanceof StudioDraftError) {
      if (err.code === 'VERSION_CONFLICT') {
        return NextResponse.json(
          {
            error: 'Draft has a newer version on the server',
            code: 'VERSION_CONFLICT',
            currentVersion: err.currentVersion,
          },
          { status: 409 }
        );
      }
      if (err.code === 'NOT_FOUND') {
        return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
      }
      if (err.code === 'TOO_LARGE') {
        return NextResponse.json({ error: 'Draft exceeds the 2 MB size limit' }, { status: 413 });
      }
      return NextResponse.json({ error: 'Invalid draft request', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to save draft' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'studio-draft-delete' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await params;
  const deleted = defaultStudioDraftStore.softDeleteForOwner(id, auth.user.id);
  if (!deleted) {
    return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
