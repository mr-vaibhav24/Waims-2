import { NextRequest, NextResponse } from 'next/server';
import { defaultNotificationStore } from '@waims/db';
import { z } from 'zod';

const MarkReadSchema = z.object({
  userId: z.string(),
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = MarkReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request', details: parsed.error.issues }, { status: 400 });
    }

    const { userId, notificationId, markAll } = parsed.data;

    if (markAll) {
      const count = defaultNotificationStore.markAllAsRead(userId);
      return NextResponse.json({ markedCount: count });
    } else if (notificationId) {
      const success = defaultNotificationStore.markAsRead(notificationId, userId);
      return NextResponse.json({ success });
    } else {
      return NextResponse.json({ error: 'Either notificationId or markAll must be specified' }, { status: 400 });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
