import { NextRequest, NextResponse } from 'next/server';
import { defaultNotificationStore } from '@waims/db';
import { NotificationPreferencesSchema } from '@waims/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId') || 'mock_user_1';

    const preferences = defaultNotificationStore.getPreferences(userId);
    return NextResponse.json({ preferences });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = NotificationPreferencesSchema.partial().safeParse(body);
    if (!parsed.success || !body.userId) {
      return NextResponse.json({ error: 'Invalid preferences payload' }, { status: 400 });
    }

    const updated = defaultNotificationStore.updatePreferences(body.userId, parsed.data);
    return NextResponse.json({ preferences: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
