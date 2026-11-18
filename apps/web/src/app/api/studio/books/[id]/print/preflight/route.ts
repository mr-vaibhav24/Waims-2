import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, PrintPreflightRequestSchema } from '@waims/types';
import { defaultDownloadsPrintStore, runPrintPreflight } from '@waims/db';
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
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'book-print-preflight' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many preflight requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: bookId } = await context.params;
  try {
    defaultDownloadsPrintStore.assertCanAccessPrint(bookId, {
      id: auth.user.id,
      role: auth.user.role,
    });
  } catch (err) {
    const meta = readErrorMeta(err);
    return NextResponse.json(
      { error: 'Print files not found', code: meta?.code ?? 'PRINT_ACCESS_DENIED' },
      { status: meta?.status ?? 404 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PrintPreflightRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid preflight payload' }, { status: 400 });
  }

  const report = runPrintPreflight(parsed.data);
  return NextResponse.json({ bookId, report });
}
