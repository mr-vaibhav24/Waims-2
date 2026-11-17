import { NextRequest, NextResponse } from 'next/server';
import { CouponEngine } from '@waims/db';
import { z } from 'zod';

const CouponRequestSchema = z.object({
  code: z.string().min(2),
  amount: z.number().positive(),
  planId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CouponRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid coupon validation request', details: parsed.error.issues }, { status: 400 });
    }

    const res = CouponEngine.validateCoupon(parsed.data.code, parsed.data.amount, parsed.data.planId);
    if (!res.valid) {
      return NextResponse.json({ valid: false, error: res.reason }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      discountAmount: res.discountAmount,
      coupon: {
        code: res.coupon?.code,
        description: res.coupon?.description,
        discountType: res.coupon?.discountType,
        discountValue: res.coupon?.discountValue,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
