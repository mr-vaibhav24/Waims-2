import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorResponse } from '@waims/types';
import { defaultRawToFineEngine } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireUser(request);
    if ('response' in auth) return auth.response;

    const { id } = await context.params;
    const result = await defaultRawToFineEngine.acceptQuote(
      {
        id: auth.user.id,
        role: auth.user.role,
        email: auth.user.email,
        name: auth.user.name
      },
      id
    );

    return NextResponse.json(
      {
        success: true,
        order: result.order,
        paymentOrderId: result.paymentOrderId,
        checkoutUrl: result.checkoutUrl
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
