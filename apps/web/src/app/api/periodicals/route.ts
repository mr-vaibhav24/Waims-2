import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET() {
  const periodicals = defaultScreenApisStore.getPeriodicals();
  return NextResponse.json({ periodicals });
}
