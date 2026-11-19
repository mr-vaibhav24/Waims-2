import { NextRequest, NextResponse } from 'next/server';
import { defaultPageDataService } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/catalog/facets
 * Computes facet counts across published catalog works for Claude's catalog filter sidebar.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'catalog-facets' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const catalog = await defaultPageDataService.listCatalog({ limit: 50 });
    const items = catalog.items;

    const streamCounts = new Map<string, number>();
    const languageCounts = new Map<string, number>();
    const typeCounts = new Map<string, number>();
    let freeCount = 0;
    let paidCount = 0;

    for (const item of items) {
      if (item.stream) {
        streamCounts.set(item.stream, (streamCounts.get(item.stream) ?? 0) + 1);
      }
      if (item.language) {
        languageCounts.set(item.language, (languageCounts.get(item.language) ?? 0) + 1);
      }
      if (item.type) {
        typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
      }
      if (item.isSample) {
        freeCount += 1;
      } else {
        paidCount += 1;
      }
    }

    const facets = {
      streams: Array.from(streamCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      languages: Array.from(languageCounts.entries())
        .map(([code, count]) => ({
          code,
          label: code === 'hi' ? 'हिन्दी' : code === 'bilingual' ? 'Bilingual (EN + HI)' : 'English',
          count,
        }))
        .sort((a, b) => b.count - a.count),
      types: Array.from(typeCounts.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      pricing: {
        free: freeCount,
        paid: paidCount,
      },
      totalPublications: items.length,
    };

    return NextResponse.json(
      { success: true, facets },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
