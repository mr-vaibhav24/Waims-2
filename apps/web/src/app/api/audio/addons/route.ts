import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { checkRateLimit, OrderAudioAddonInputSchema, toSafeErrorResponse } from '@waims/types';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const bookId = url.searchParams.get('bookId') || 'default-book';
  const addons = defaultScreenApisStore.getAudioAddons(bookId);
  return NextResponse.json({ addons });
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'audio-addon-order' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = OrderAudioAddonInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid order input', details: parsed.error.issues }, { status: 400 });
    }
    const addon = defaultScreenApisStore.orderAudioAddon(parsed.data.bookId, parsed.data.addonType);
    return NextResponse.json({ ok: true, addon });
  } catch (err) {
    if (err instanceof Error && err.message === 'ADDON_NOT_FOUND') {
      return NextResponse.json({ error: 'Requested audio add-on not found' }, { status: 404 });
    }
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

