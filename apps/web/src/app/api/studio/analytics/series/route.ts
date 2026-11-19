import { NextRequest, NextResponse } from 'next/server';
import { defaultAnalyticsEngine, defaultStudioDraftStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'author-analytics-series' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const auth = requireUser(request);
  const authorId = !('response' in auth) ? auth.user.id : (request.nextUrl.searchParams.get('authorId') || 'author-1');

  const daysParam = Number(request.nextUrl.searchParams.get('days')) || 30;
  const days = Math.min(365, Math.max(7, daysParam));

  const drafts = defaultStudioDraftStore.listForOwner(authorId);
  const pubs = drafts.map((d) => ({ id: d.id, title: d.title }));

  const series = defaultAnalyticsEngine.getAuthorAnalyticsSeries(authorId, days, pubs);
  return NextResponse.json(series);
}
