import { NextRequest, NextResponse } from 'next/server';
import { defaultPageDataService } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/catalog?type=&stream=&language=&status=&sort=&q=&page=&limit=
 * Read-only, published-only paginated catalog endpoint for P1-T07.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'page-catalog-list' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const data = await defaultPageDataService.listCatalog({
      type: (searchParams.get('type') || undefined) as 'book' | 'article' | 'white_paper' | undefined,
      stream: searchParams.get('stream') || undefined,
      language: (searchParams.get('language') || undefined) as 'en' | 'hi' | 'bilingual' | undefined,
      status: (searchParams.get('status') || undefined) as 'published' | 'accepting_chapters' | 'pre_launch' | undefined,
      sort: (searchParams.get('sort') || undefined) as 'newest' | 'oldest' | 'title_asc' | 'title_desc' | 'qrate_desc' | undefined,
      q: searchParams.get('q') || undefined,
      page: searchParams.get('page') ? Number(searchParams.get('page')) : undefined,
      limit: searchParams.get('limit') ? Number(searchParams.get('limit')) : undefined
    });

    return NextResponse.json(
      { success: true, ...data },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=30' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
