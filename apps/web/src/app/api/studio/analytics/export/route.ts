import { NextRequest, NextResponse } from 'next/server';
import { defaultAnalyticsEngine, defaultStudioDraftStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'author-analytics-export' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const auth = requireUser(request);
  const authorId = !('response' in auth) ? auth.user.id : (request.nextUrl.searchParams.get('authorId') || 'author-1');

  const daysParam = Number(request.nextUrl.searchParams.get('days')) || 30;
  const days = Math.min(365, Math.max(7, daysParam));

  const drafts = defaultStudioDraftStore.listForOwner(authorId);
  const pubs = drafts.map((d) => ({ id: d.id, title: d.title }));

  const csv = defaultAnalyticsEngine.getAuthorAnalyticsCsv(authorId, days, pubs);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="author-analytics-${days}d.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
