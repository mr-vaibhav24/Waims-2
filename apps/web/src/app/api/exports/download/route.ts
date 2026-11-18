import { NextRequest, NextResponse } from 'next/server';
import { defaultExportEngine } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'exports-download' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many download requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const fileKey = searchParams.get('key');
  const expiresStr = searchParams.get('expires');
  const sig = searchParams.get('sig');

  if (!fileKey || !expiresStr || !sig) {
    return NextResponse.json(
      { error: 'Missing signed download parameters (key, expires, sig)' },
      { status: 400 }
    );
  }

  const expires = parseInt(expiresStr, 10);
  if (Number.isNaN(expires)) {
    return NextResponse.json({ error: 'Invalid expires timestamp' }, { status: 400 });
  }

  try {
    const fileResult = defaultExportEngine.getFile(fileKey, expires, sig);
    if (!fileResult) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const fileName = fileKey.split('/').pop() || 'download';

    return new NextResponse(new Uint8Array(fileResult.buffer), {
      status: 200,
      headers: {
        'Content-Type': fileResult.mimeType,
        'Content-Length': String(fileResult.buffer.length),
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Download failed';
    const status = message.includes('Unauthorized') ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? 'Not found' : 'Export request failed' }, { status: status === 403 ? 404 : status });
  }
}

