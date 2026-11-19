import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { AudioBadgeSchema } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const badge = defaultScreenApisStore.getAudioBadge(id);
  return NextResponse.json(badge);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = AudioBadgeSchema.safeParse({ ...body, bookId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid audio badge payload', details: parsed.error.issues }, { status: 400 });
    }
    defaultScreenApisStore.setAudioBadge(parsed.data);
    return NextResponse.json({ ok: true, badge: parsed.data });
  } catch {
    return NextResponse.json({ error: 'Failed to save audio badge' }, { status: 500 });
  }
}
