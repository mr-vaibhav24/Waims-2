import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, GeneratePrintPdfRequestSchema } from '@waims/types';
import { defaultDownloadsPrintStore } from '@waims/db';
import { requireUser, workerFetch } from '../../../../../../../lib/api-auth';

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
  const rate = checkRateLimit(req, { limit: 15, windowMs: 60_000, bucket: 'book-print-generate' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many print generation requests' },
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

  const parsed = GeneratePrintPdfRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid print generation payload' }, { status: 400 });
  }

  const { id: bookId } = await context.params;
  const ghostscriptRunner = async (pdfBuffer: Buffer, standard: string, iccProfile: string) => {
    try {
      const res = await workerFetch(
        '/print/cmyk-pdfx',
        { pdfBase64: pdfBuffer.toString('base64'), standard, iccProfile },
        45_000
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { pdfBase64?: string };
      return typeof data.pdfBase64 === 'string' ? Buffer.from(data.pdfBase64, 'base64') : null;
    } catch {
      return null;
    }
  };

  try {
    const result = await defaultDownloadsPrintStore.generatePrintPackage(
      bookId,
      parsed.data,
      { id: auth.user.id, role: auth.user.role },
      ghostscriptRunner
    );
    return NextResponse.json({ print: result });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Print generation failed', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to generate print-ready PDF' }, { status: 500 });
  }
}
