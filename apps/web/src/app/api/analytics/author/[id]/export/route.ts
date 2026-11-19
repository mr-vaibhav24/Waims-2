import { NextRequest, NextResponse } from 'next/server';
import { defaultAnalyticsEngine, defaultStudioDraftStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'author-analytics-export' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { id } = await context.params;
  const daysParam = Number(request.nextUrl.searchParams.get('days')) || 30;
  const days = Math.min(365, Math.max(7, daysParam));

  const drafts = defaultStudioDraftStore.listForOwner(id);
  const pubs = drafts.map((d) => ({ id: d.id, title: d.title }));

  const csv = defaultAnalyticsEngine.getAuthorAnalyticsCsv(id, days, pubs);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="author-analytics-${days}d.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
