import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { OrderPressReleaseInputSchema } from '@waims/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = OrderPressReleaseInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid press release order payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const ordered = defaultScreenApisStore.orderPressRelease(parsed.data);
    return NextResponse.json({ ok: true, pressRelease: ordered }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to order press release' }, { status: 500 });
  }
}
