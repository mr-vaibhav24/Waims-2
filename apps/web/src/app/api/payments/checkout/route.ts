import { NextRequest, NextResponse } from 'next/server';
import { CheckoutSessionRequestSchema, checkRateLimit } from '@waims/types';
import { defaultPaymentEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Checkout rate limit exceeded' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = CheckoutSessionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid checkout parameters', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const session = await defaultPaymentEngine.createCheckout(parsed.data);
    return NextResponse.json(session, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Checkout failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
