import { NextRequest, NextResponse } from 'next/server';
import { defaultPageDataService } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/catalog/[slug]
 * Read-only public book detail + published chapters + authors + assessor-confirmed Qrate card (P1-T09).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'page-catalog-detail' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { slug } = await context.params;
    const data = await defaultPageDataService.getCatalogBySlug(slug);
    return NextResponse.json(
      { success: true, ...data },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=30' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
