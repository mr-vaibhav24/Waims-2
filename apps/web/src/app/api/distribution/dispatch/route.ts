import { NextRequest, NextResponse } from 'next/server';
import {
  DistributionChannelKeySchema,
  checkRateLimit,
} from '@waims/types';
import {
  DistributionManager,
} from '@waims/db';
import { z } from 'zod';
import { requireUser } from '@/lib/api-auth';

const g_dist = globalThis as unknown as { __waimsDistributionManager?: DistributionManager };
const globalManager = (g_dist.__waimsDistributionManager ??= new DistributionManager());

const DispatchRequestSchema = z.object({
  bookId: z.string().min(1),
  channel: DistributionChannelKeySchema,
  isbn: z.string().min(10),
  narrationType: z.enum(['ai_generated', 'human_recorded']).optional().default('ai_generated'),
  hasAiDisclosure: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'dist-dispatch' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  try {
    const rawBody = await request.json();
    const parsed = DispatchRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid dispatch parameters', details: parsed.error.format() }, { status: 400 });
    }

    const { bookId, channel, isbn, narrationType, hasAiDisclosure } = parsed.data;

    const res = await globalManager.dispatchToChannel(bookId, channel, {
      isbn,
      narrationType,
      hasAiDisclosure,
    });

    const summary = globalManager.getSummary(bookId);

    return NextResponse.json({
      dispatched: res,
      summary,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to dispatch distribution job' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('bookId')?.trim();
  if (!bookId) {
    return NextResponse.json({ error: 'bookId query parameter is required' }, { status: 400 });
  }
  const summary = globalManager.getSummary(bookId);
  return NextResponse.json(summary);
}

