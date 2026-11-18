import { NextRequest, NextResponse } from 'next/server';
import {
  CreateRawToFineOrderInputSchema,
  SlidingWindowRateLimiter,
  toSafeErrorResponse
} from '@waims/types';
import { defaultRawToFineEngine, getPublishedRawToFinePriceList } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

const intakeLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 20 });

export async function GET(request: NextRequest) {
  try {
    const wantPriceList = request.nextUrl.searchParams.get('priceList');
    if (wantPriceList === '1' || wantPriceList === 'true') {
      return NextResponse.json(
        { success: true, priceList: getPublishedRawToFinePriceList() },
        { status: 200, headers: { 'Cache-Control': 'public, max-age=600' } }
      );
    }

    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const orders = defaultRawToFineEngine.listOrders({
      id: auth.user.id,
      role: auth.user.role,
      email: auth.user.email,
      name: auth.user.name
    });

    return NextResponse.json(
      { success: true, orders, priceList: getPublishedRawToFinePriceList() },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const rate = intakeLimiter.check(`rtf-create:${auth.user.id}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many upload requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = CreateRawToFineOrderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid Raw to Fine upload payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const order = await defaultRawToFineEngine.createOrder(
      {
        id: auth.user.id,
        role: auth.user.role,
        email: auth.user.email,
        name: auth.user.name
      },
      parsed.data
    );

    return NextResponse.json(
      { success: true, order },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
