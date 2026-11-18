import { NextRequest, NextResponse } from 'next/server';
import { RecommendationsEngine } from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';

const g_recs = globalThis as unknown as { __waimsRecommendationsEngine?: RecommendationsEngine };

export async function GET(request: NextRequest) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Admin privileges required' },
        { status: 403 }
      );
    }

    try {
      const workerRes = await workerFetch('/ai/recommendations/admin/stats', {}, 3000);
      if (workerRes.ok) {
        const stats = await workerRes.json();
        return NextResponse.json({ success: true, ...stats });
      }
    } catch {
      // Fallback to in-process recommendation stats
    }

    const engine = (g_recs.__waimsRecommendationsEngine ??= new RecommendationsEngine([]));
    return NextResponse.json({
      success: true,
      ...engine.getAdminStats(),
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to load recommendation stats' },
      { status: 500 }
    );
  }
}
