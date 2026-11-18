import { NextResponse } from 'next/server';
import { defaultGitHubSyncClient } from '@waims/db';

export async function GET() {
  try {
    const syncState = await defaultGitHubSyncClient.getSyncState();
    return NextResponse.json(syncState);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Sync failed' }, { status: 500 });
  }
}

