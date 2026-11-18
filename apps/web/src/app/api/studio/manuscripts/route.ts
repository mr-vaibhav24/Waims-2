import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, UploadManuscriptRequestSchema } from '@waims/types';
import { defaultManuscriptUploadStore, type OcrRunner } from '@waims/db';
import { requireUser, workerFetch } from '../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

const workerOcrRunner: OcrRunner = async (pdfBuffer, language) => {
  try {
    const res = await workerFetch(
      '/importers/ocr-pdf',
      { pdfBase64: pdfBuffer.toString('base64'), language },
      20_000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { text?: string };
    return typeof data.text === 'string' && data.text.trim().length > 0 ? data.text : null;
  } catch {
    return null;
  }
};

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const manuscripts = defaultManuscriptUploadStore.listForActor({
    id: auth.user.id,
    role: auth.user.role,
  });
  return NextResponse.json({ manuscripts });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'studio-manuscript-upload' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many manuscript upload requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'publication.create') && !can(auth.user, 'submission.create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = UploadManuscriptRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid manuscript upload payload' }, { status: 400 });
  }

  try {
    const manuscript = await defaultManuscriptUploadStore.uploadManuscript(
      parsed.data,
      { id: auth.user.id, name: auth.user.name },
      workerOcrRunner
    );
    return NextResponse.json({ manuscript }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json(
        { error: 'Manuscript upload rejected', code: meta.code },
        { status: meta.status }
      );
    }
    return NextResponse.json({ error: 'Failed to process manuscript upload' }, { status: 500 });
  }
}
