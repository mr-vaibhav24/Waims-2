import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultAnalyticsEngine, defaultDownloadsPrintStore } from '@waims/db';
import { getStudioAccess } from '../../../../components/studio/guard';

/* P3-T09 CSV export: the signed-in author's own publications only; rate limited. */
export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'author-analytics-csv' });
  if (!rate.allowed) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  const access = await getStudioAccess();
  if (access.redirectTo || !access.user.id) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

  const days = [7, 30, 90].includes(Number(req.nextUrl.searchParams.get('days'))) ? Number(req.nextUrl.searchParams.get('days')) : 30;
  const mine = defaultDownloadsPrintStore.listBooksForOwner(access.user.id);
  if (!mine.length) return NextResponse.json({ error: 'No published work yet' }, { status: 404 });

  const csv = defaultAnalyticsEngine.getAuthorAnalyticsCsv(access.user.id, days, mine.map((b) => ({ id: b.bookId, title: b.title })));
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="waims-analytics-${days}d.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
