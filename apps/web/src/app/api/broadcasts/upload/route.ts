import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { UploadBroadcastMediaRequestSchema } from '@waims/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = UploadBroadcastMediaRequestSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid broadcast upload parameters', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const episode = defaultScreenApisStore.uploadBroadcastMedia(parsed.data);

    return NextResponse.json({
      success: true,
      episode,
      message: 'Broadcast media uploaded and published successfully.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error processing broadcast upload', details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET() {
  defaultScreenApisStore.ensureSeeded();
  const episodes = defaultScreenApisStore.getBroadcastEpisodes();
  return NextResponse.json({ episodes, count: episodes.length });
}
