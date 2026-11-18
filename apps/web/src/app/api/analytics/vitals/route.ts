import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, CoreWebVitalsMetricSchema, type CoreWebVitalsMetric, type WebVitalMetricName } from '@waims/types';
import { evaluateWebVital } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

// Process-scoped ring buffer for recent web vitals (100 items)
const g_vitals = globalThis as unknown as { __waimsRecentVitals?: CoreWebVitalsMetric[] };
const RECENT_VITALS = (g_vitals.__waimsRecentVitals ??= []);
const MAX_BUFFER = 100;

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'analytics-vitals' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds || 60) } }
    );
  }

  try {
    const raw = await request.json();
    const rating = evaluateWebVital(raw.name, raw.value);

    const metric: CoreWebVitalsMetric = {
      id: raw.id || crypto.randomUUID(),
      name: raw.name,
      value: raw.value,
      rating,
      delta: raw.delta,
      path: raw.path || '/',
      navigationType: raw.navigationType,
      timestamp: raw.timestamp || new Date().toISOString(),
    };

    const parsed = CoreWebVitalsMetricSchema.safeParse(metric);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid web vitals payload' }, { status: 400 });
    }

    RECENT_VITALS.unshift(parsed.data);
    if (RECENT_VITALS.length > MAX_BUFFER) {
      RECENT_VITALS.pop();
    }

    return NextResponse.json({ status: 'recorded', rating });
  } catch {
    return NextResponse.json({ error: 'Malformed telemetry' }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  // Aggregate averages per metric
  const aggregates: Record<string, { avg: number; count: number; goodCount: number }> = {};

  for (const v of RECENT_VITALS) {
    if (!aggregates[v.name]) {
      aggregates[v.name] = { avg: 0, count: 0, goodCount: 0 };
    }
    aggregates[v.name].avg += v.value;
    aggregates[v.name].count++;
    if (v.rating === 'good') {
      aggregates[v.name].goodCount++;
    }
  }

  const summary: Record<string, { value: number; rating: string; goodPercentage: number }> = {};
  for (const [name, data] of Object.entries(aggregates)) {
    const mean = Math.round((data.avg / data.count) * 100) / 100;
    const rating = evaluateWebVital(name as WebVitalMetricName, mean);
    summary[name] = {
      value: mean,
      rating,
      goodPercentage: Math.round((data.goodCount / data.count) * 100),
    };
  }

  return NextResponse.json({
    metrics: summary,
    sampleCount: RECENT_VITALS.length,
    recent: RECENT_VITALS.slice(0, 20),
  });
}