import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultApiKeyManager, defaultAuthEngine } from '@waims/db';
import { extractClientIp } from '../../../../../../lib/public-api-auth';

function resolveSessionUser(request: NextRequest) {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) return null;
  const validated = defaultAuthEngine.validateSession(sessionToken);
  return validated?.user ?? null;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimit = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'dev-keys-rotate' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const user = resolveSessionUser(request);
  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required.' } },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const { id } = await context.params;
    const rotated = defaultApiKeyManager.rotateKey(user, id, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    return NextResponse.json(
      { success: true, ...rotated },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache'
        }
      }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, {
      status: safe.status,
      headers: { 'Cache-Control': 'no-store' }
    });
  }
}
