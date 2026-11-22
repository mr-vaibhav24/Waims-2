import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET() {
  const calls = defaultScreenApisStore.getAllCallForPapers();
  return NextResponse.json({ callsForPapers: calls });
}
