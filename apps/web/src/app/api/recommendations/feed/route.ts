import { NextRequest, NextResponse } from 'next/server';
import {
  RecommendationFeedRequestSchema,
  checkRateLimit,
} from '@waims/types';
import {
  defaultAuthEngine,
  RecommendationsEngine,
} from '@waims/db';
import { workerFetch } from '@/lib/api-auth';

// Process-scoped recommendation engine (starts empty until real published books are registered)
const g_recs = globalThis as unknown as { __waimsRecommendationsEngine?: RecommendationsEngine };
const fallbackEngine = (g_recs.__waimsRecommendationsEngine ??= new RecommendationsEngine([]));

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds || 60) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = RecommendationFeedRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid recommendation parameters', details: parseResult.error.format() },
        { status: 400 }
      );
    }

    const reqData = parseResult.data;

    // Resolve user session if cookie exists
    const token = request.cookies.get('waims_session')?.value;
    const session = token ? defaultAuthEngine.validateSession(token) : null;
    const userId = session?.user?.id || reqData.userId;

    // 1. Try Python worker endpoint
    try {
      const workerRes = await workerFetch('/ai/recommendations/feed', {
        user_id: userId,
        book_id: reqData.bookId,
        limit: reqData.limit || 6,
        variant: reqData.variant || 'auto',
        include_editorial: reqData.includeEditorial !== false,
        dpdp_consent: reqData.dpdpConsent !== false,
      }, 3000);

      if (workerRes.ok) {
        const workerData = await workerRes.json();
        return NextResponse.json({
          success: true,
          ...workerData,
        });
      }
    } catch {
      // Fallback to in-process @waims/db recommendation engine
    }

    // 2. In-process fallback execution
    const feed = fallbackEngine.getFeed({
      ...reqData,
      userId,
    });

    return NextResponse.json({
      success: true,
      ...feed,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to fetch recommendations' },
      { status: 500 }
    );
  }
}
