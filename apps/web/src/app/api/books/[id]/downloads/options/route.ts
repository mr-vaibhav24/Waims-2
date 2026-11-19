import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultDownloadsPrintStore } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';
import { ensureBookRegisteredForDownload } from '../../../../../../lib/downloads';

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
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'book-download-options' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: bookId } = await context.params;
  await ensureBookRegisteredForDownload(bookId);
  try {
    const options = defaultDownloadsPrintStore.listReaderDownloadOptions(bookId, {
      id: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
      role: auth.user.role,
    });
    return NextResponse.json({ bookId, options });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Downloads unavailable', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to load download options' }, { status: 500 });
  }
}
