import { NextResponse } from 'next/server';
import { DEFAULT_PRICING_PLANS, DEFAULT_ADDONS } from '@waims/db';

export async function GET() {
  return NextResponse.json({
    plans: DEFAULT_PRICING_PLANS,
    addons: DEFAULT_ADDONS,
  });
}
