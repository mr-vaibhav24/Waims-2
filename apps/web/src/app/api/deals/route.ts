import { NextRequest, NextResponse } from 'next/server';
import { defaultDealPipelineEngine } from '@waims/db';
import {
  CreateDealRequestSchema,
  DealServiceTypeSchema,
  DealStageSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/deals
 * Lists deals visible to the signed-in actor (admins: all, consultants: assigned only, customers: own only).
 * Supports ?view=board for grouped pipeline board columns, or ?bookingId=... for booking lookup.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'deals-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const view = searchParams.get('view');
    const bookingId = searchParams.get('bookingId');

    if (bookingId) {
      const deal = defaultDealPipelineEngine.findDealByBookingId(auth.user, bookingId);
      return NextResponse.json({ success: true, deal }, { status: 200, headers: NO_STORE });
    }

    if (view === 'board') {
      const board = defaultDealPipelineEngine.getBoard(auth.user);
      return NextResponse.json({ success: true, board }, { status: 200, headers: NO_STORE });
    }

    const stageParam = searchParams.get('stage');
    const serviceParam = searchParams.get('serviceType');
    const assignedParam = searchParams.get('assignedConsultantId');

    const stageParsed = stageParam ? DealStageSchema.safeParse(stageParam) : null;
    if (stageParsed && !stageParsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid stage filter.' }, { status: 400, headers: NO_STORE });
    }

    const serviceParsed = serviceParam ? DealServiceTypeSchema.safeParse(serviceParam) : null;
    if (serviceParsed && !serviceParsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid serviceType filter.' }, { status: 400, headers: NO_STORE });
    }

    const deals = defaultDealPipelineEngine.listDeals(auth.user, {
      stage: stageParsed?.success ? stageParsed.data : undefined,
      serviceType: serviceParsed?.success ? serviceParsed.data : undefined,
      assignedConsultantId: assignedParam || undefined
    });

    return NextResponse.json({ success: true, deals }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * POST /api/deals
 * Creates a new service deal (optionally linked to a bookingId).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'deals-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateDealRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid deal payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const deal = await defaultDealPipelineEngine.createDeal(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, deal }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
