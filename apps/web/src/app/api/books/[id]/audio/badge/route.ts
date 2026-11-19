import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const badge = defaultScreenApisStore.getAudioBadge(id);
  return NextResponse.json(badge);
}

