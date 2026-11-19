import { NextRequest, NextResponse } from 'next/server';
import { PaymentProviderSchema } from '@waims/types';
import { defaultPaymentEngine } from '@waims/db';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const parsedProvider = PaymentProviderSchema.safeParse(rawProvider);
  if (!parsedProvider.success) {
    return NextResponse.json({ error: 'Unsupported payment provider' }, { status: 400 });
  }

  const provider = parsedProvider.data;
  const rawBody = await request.text();

  // Extract provider-specific signature
  const signature =
    request.headers.get('x-gokwik-signature') ||
    request.headers.get('x-razorpay-signature') ||
    request.headers.get('paypal-transmission-sig') ||
    '';

  const webhookSecret =
    (provider === 'razorpay' ? process.env.RAZORPAY_WEBHOOK_SECRET : undefined) ||
    process.env.PAYMENT_WEBHOOK_SECRET ||
    'dev_payment_webhook_secret_key_2026';

  const result = await defaultPaymentEngine.handleWebhook(
    provider,
    rawBody,
    signature,
    webhookSecret
  );

  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Webhook verification failed' }, { status: 401 });
  }

  return NextResponse.json({
    received: true,
    duplicate: result.duplicate || false,
    orderId: result.event?.orderId,
    status: result.event?.status
  });
}
