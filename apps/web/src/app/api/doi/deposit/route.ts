import { NextRequest, NextResponse } from 'next/server';
import {
  CrossrefDepositRequestSchema,
  checkRateLimit,
} from '@waims/types';
import {
  CrossrefDepositClient,
} from '@waims/db';
import { requireUser, workerFetch } from '@/lib/api-auth';

const fallbackClient = new CrossrefDepositClient();

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'doi-deposit' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Maximum 30 requests per minute.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
    );
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  try {
    const rawBody = await request.json();
    const parsed = CrossrefDepositRequestSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid deposit request format', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    // First attempt delegating to worker FastAPI service
    try {
      const workerRes = await workerFetch('/ai/doi/deposit', payload, 5000);
      if (workerRes.ok) {
        const workerData = await workerRes.json();
        return NextResponse.json(workerData);
      }
    } catch {
      // Worker offline / timeout; seamlessly fall back to local @waims/db client
    }

    const localResult = await fallbackClient.submitDeposit(payload);
    return NextResponse.json(localResult);
  } catch {
    return NextResponse.json({ error: 'Crossref deposit failed' }, { status: 500 });
  }
}
