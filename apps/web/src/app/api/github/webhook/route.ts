import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyGitHubWebhookSignature, defaultGitHubSyncClient } from '@waims/db';

export async function POST(request: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET || 'waims-dev-webhook-secret';
  const signature = request.headers.get('x-hub-signature-256');
  const event = request.headers.get('x-github-event') || 'ping';

  const rawBody = await request.text();

  const isValid = verifyGitHubWebhookSignature(rawBody, signature, secret);
  if (!isValid) {
    return NextResponse.json({ error: 'Invalid HMAC signature' }, { status: 401 });
  }

  // Signature is authentic: Invalidate sync cache to reflect new remote state
  defaultGitHubSyncClient.invalidateCache();

  return NextResponse.json({
    status: 'acknowledged',
    event,
    receivedAt: new Date().toISOString(),
  });
}

