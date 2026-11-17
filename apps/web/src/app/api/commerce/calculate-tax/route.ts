import { NextRequest, NextResponse } from 'next/server';
import { calculateGstBreakdown } from '@waims/db';
import { z } from 'zod';

const TaxRequestSchema = z.object({
  taxableAmount: z.number().nonnegative(),
  buyerCountry: z.string().default('IN'),
  buyerStateCode: z.string().optional(),
  buyerGstin: z.string().optional(),
  sacCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = TaxRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid tax calculation request', details: parsed.error.issues }, { status: 400 });
    }

    const breakdown = calculateGstBreakdown(parsed.data);
    return NextResponse.json({ breakdown });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
