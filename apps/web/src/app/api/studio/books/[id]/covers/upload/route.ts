import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, UploadCoverAssetSchema } from '@waims/types';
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'cover-asset-upload' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many upload requests' },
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

  const parsed = UploadCoverAssetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid cover upload payload' }, { status: 400 });
  }

  const { id: bookId } = await context.params;
  try {
    const asset = defaultCoverStudioStore.uploadAsset(bookId, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Cover upload rejected', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to upload cover asset' }, { status: 500 });
  }
}
