import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, UpdateCoverDesignSchema } from '@waims/types';
import { defaultCoverStudioStore } from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; designId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: bookId, designId } = await context.params;
  try {
    const design = defaultCoverStudioStore.getDesign(bookId, designId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    if (!design) {
      return NextResponse.json({ error: 'Cover design not found' }, { status: 404 });
    }
    return NextResponse.json({ design });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Cover design not found', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to load cover design' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; designId: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'cover-design-patch' });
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

  const parsed = UpdateCoverDesignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid cover design update' }, { status: 400 });
  }

  const { id: bookId, designId } = await context.params;
  try {
    const design = defaultCoverStudioStore.updateDesign(bookId, designId, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ design });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Cover design update failed', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to update cover design' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; designId: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: bookId, designId } = await context.params;
  try {
    const deleted = defaultCoverStudioStore.deleteDesign(bookId, designId, {
      id: auth.user.id,
      role: auth.user.role,
    });
    if (!deleted) {
      return NextResponse.json({ error: 'Cover design not found' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, designId });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Cover design not found', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to delete cover design' }, { status: 500 });
  }
}
