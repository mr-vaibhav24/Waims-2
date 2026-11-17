import { NextRequest, NextResponse } from 'next/server';
import { defaultAnalyticsEngine } from '@waims/db';
import { z } from 'zod';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;

  const validUuid = z.string().uuid().safeParse(bookId);
  if (!validUuid.success) {
    return NextResponse.json({ error: 'Invalid book UUID' }, { status: 400 });
  }

  const counters = defaultAnalyticsEngine.getBookCounters(bookId);

  return NextResponse.json(counters, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30',
      'X-Live-Counters': 'active'
    }
  });
}
