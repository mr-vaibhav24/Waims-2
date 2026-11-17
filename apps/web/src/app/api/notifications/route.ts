import { NextRequest, NextResponse } from 'next/server';
import { defaultNotificationStore, notify } from '@waims/db';
import { NotificationPayloadSchema } from '@waims/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId') || 'mock_user_1';

    const notifications = defaultNotificationStore.getNotifications(userId);
    const unreadCount = defaultNotificationStore.getUnreadCount(userId);

    return NextResponse.json({ notifications, unreadCount });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = NotificationPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid notification payload', details: parsed.error.issues }, { status: 400 });
    }

    const result = await notify(parsed.data);
    return NextResponse.json({ result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
