import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultApiKeyManager, defaultAuthEngine } from '@waims/db';
import { extractClientIp } from '../../../../../lib/public-api-auth';

function resolveSessionUser(request: NextRequest) {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) return null;
  const validated = defaultAuthEngine.validateSession(sessionToken);
  return validated?.user ?? null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dev-keys-detail' });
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
    const key = defaultApiKeyManager.getKeyById(user, id);
    const usage = defaultApiKeyManager.getUsageStats(user, id);

    return NextResponse.json(
      { success: true, data: key, usage },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, {
      status: safe.status,
      headers: { 'Cache-Control': 'no-store' }
    });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimit = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'dev-keys-revoke' });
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
    let reason: string | undefined;
    try {
      const body = await request.json();
      if (body && typeof body.reason === 'string') {
        reason = body.reason;
      }
    } catch {
      // Optional JSON body on DELETE
    }

    const revoked = defaultApiKeyManager.revokeKey(user, id, reason, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    return NextResponse.json(
      { success: true, data: revoked },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, {
      status: safe.status,
      headers: { 'Cache-Control': 'no-store' }
    });
  }
}
