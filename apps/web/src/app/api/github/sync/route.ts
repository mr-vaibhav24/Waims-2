import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { defaultGitHubSyncClient } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  try {
    const syncState = await defaultGitHubSyncClient.getSyncState();
    return NextResponse.json(syncState);
  } catch {
    return NextResponse.json({ error: 'GitHub sync failed' }, { status: 500 });
  }
}

