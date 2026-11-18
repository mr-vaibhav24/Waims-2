import { NextRequest, NextResponse } from 'next/server';
import { defaultAudioStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'audio-manifest' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const manifest = defaultAudioStore.getManifest(id);
  if (!manifest) {
    return NextResponse.json({ error: `Audiobook manifest for book ${id} not found` }, { status: 404 });
  }

  return NextResponse.json({ success: true, manifest });
}
