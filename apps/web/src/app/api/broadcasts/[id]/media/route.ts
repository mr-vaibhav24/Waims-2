import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore, defaultBroadcastEngine } from '@waims/db';
import { SaveBroadcastMediaInputSchema } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const media = defaultScreenApisStore.getBroadcastMedia(id);
    if (!media) {
      return NextResponse.json({ error: 'Broadcast media record not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, media });
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve broadcast media' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = requireUser(request);
    const uploader = 'user' in auth ? auth.user.id : 'media_team';

    const body = await request.json();
    const parsed = SaveBroadcastMediaInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid broadcast media payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const saved = defaultScreenApisStore.saveBroadcastMedia(id, parsed.data, uploader);

    // Also advance the broadcast engine stage to 'recorded' if auth user is present
    if ('user' in auth) {
      try {
        await defaultBroadcastEngine.advanceStage(auth.user, id, {
          stage: 'recorded',
          notes: 'Media and audio summary attached by media team.',
        });
      } catch {
        // Stage advancement optional if broadcast record was created separately
      }
    }

    return NextResponse.json({ success: true, media: saved }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to save broadcast media' }, { status: 500 });
  }
}
