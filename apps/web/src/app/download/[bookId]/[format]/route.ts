import { NextResponse } from 'next/server';
import { defaultDownloadsPrintStore } from '@waims/db';
import { DigitalDownloadFormatSchema } from '@waims/types';
import { downloader, ensureBookRegisteredForDownload } from '../../../../lib/downloads';

/*
 * Reader download (P2-T26b): signed-in reader; entitlement re-checked on every request (free →
 * anyone signed in; paid → buyer, member, author or staff; watermarked). Never cached.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ bookId: string; format: string }> }) {
  const { bookId, format } = await params;
  const user = await downloader();
  if (!user) {
    const nextPath = encodeURIComponent(new URL(req.url).pathname);
    return new NextResponse(null, { status: 303, headers: { Location: `/login?next=${nextPath}` } });
  }
  const f = DigitalDownloadFormatSchema.safeParse(format);
  if (!f.success || !/^[A-Za-z0-9_-]{1,80}$/.test(bookId)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await ensureBookRegisteredForDownload(bookId);
  try {
    const r = defaultDownloadsPrintStore.renderDigitalDownload(bookId, f.data, user);
    return new NextResponse(new Uint8Array(r.buffer), { headers: { 'Content-Type': r.contentType, 'Content-Disposition': `attachment; filename="${r.filename}"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    const code = (e as { code?: string }).code;
    const status = code === 'ENTITLEMENT_REQUIRED' || code === 'DOWNLOAD_DISABLED' ? 403 : 404;
    return NextResponse.json({ error: status === 403 ? 'Download not available for your account' : 'Not found' }, { status });
  }
}
