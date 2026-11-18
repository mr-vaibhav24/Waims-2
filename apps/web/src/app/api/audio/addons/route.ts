import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { OrderAudioAddonInputSchema } from '@waims/types';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const bookId = url.searchParams.get('bookId') || 'default-book';
  const addons = defaultScreenApisStore.getAudioAddons(bookId);
  return NextResponse.json({ addons });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = OrderAudioAddonInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid order input' }, { status: 400 });
    }
    const addon = defaultScreenApisStore.orderAudioAddon(parsed.data.bookId, parsed.data.addonType);
    return NextResponse.json({ ok: true, addon });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not process audio addon order' }, { status: 500 });
  }
}

