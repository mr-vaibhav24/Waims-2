import { NextRequest, NextResponse } from 'next/server';
import { defaultMatchingEngine } from '@waims/db';
import { PlacementRecommendationRequestSchema, checkRateLimit } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'placement-recommendations' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PlacementRecommendationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid recommendation request parameters', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const recommendations = defaultMatchingEngine.recommendBooks(parsed.data);
    return NextResponse.json({
      success: true,
      chapterId: parsed.data.chapterId,
      recommendations,
      individualBookAvailable: true,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to calculate placement recommendations' }, { status: 500 });
  }
}
