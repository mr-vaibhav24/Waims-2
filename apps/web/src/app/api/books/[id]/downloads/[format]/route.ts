import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, DigitalDownloadFormatSchema } from '@waims/types';
import { defaultDownloadsPrintStore, verifyDownloadToken } from '@waims/db';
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
  context: { params: Promise<{ id: string; format: string }> }
) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'book-digital-download' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many download requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id: bookId, format: rawFormat } = await context.params;
  await ensureBookRegisteredForDownload(bookId);
  const parsedFormat = DigitalDownloadFormatSchema.safeParse(rawFormat);
  if (!parsedFormat.success) {
    return NextResponse.json(
      { error: 'Unsupported download format (supported: pdf_single, pdf_spread, epub)' },
      { status: 400 }
    );
  }

  const token = req.nextUrl.searchParams.get('token');
  if (
    token &&
    !verifyDownloadToken(token, {
      bookId,
      userId: auth.user.id,
      format: parsedFormat.data,
    })
  ) {
    return NextResponse.json({ error: 'Expired or invalid download link' }, { status: 403 });
  }

  try {
    const rendered = defaultDownloadsPrintStore.renderDigitalDownload(bookId, parsedFormat.data, {
      id: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
      role: auth.user.role,
    });
    return new NextResponse(new Uint8Array(rendered.buffer), {
      status: 200,
      headers: {
        'Content-Type': rendered.contentType,
        'Content-Disposition': `attachment; filename="${rendered.filename}"`,
        'X-WAIMS-Watermarked': rendered.watermarked ? 'true' : 'false',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Download denied', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to generate download' }, { status: 500 });
  }
}
