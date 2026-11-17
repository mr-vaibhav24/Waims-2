import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  toSafeErrorResponse,
  type ApiKeyStatus
} from '@waims/types';
import { defaultApiKeyManager, defaultAuthEngine } from '@waims/db';
import { extractClientIp } from '../../../../lib/public-api-auth';

function resolveSessionUser(request: NextRequest) {
  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) return null;
  const validated = defaultAuthEngine.validateSession(sessionToken);
  return validated?.user ?? null;
}

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'dev-keys-list' });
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
    const sp = new URL(request.url).searchParams;
    const statusParam = sp.get('status') as ApiKeyStatus | null;
    const ownerIdParam = sp.get('ownerId') ?? undefined;
    const keys = defaultApiKeyManager.listKeys(user, {
      status: statusParam ?? undefined,
      ownerId: ownerIdParam
    });

    return NextResponse.json(
      { success: true, data: keys },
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

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'dev-keys-create' });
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
    const body = await request.json();
    const created = defaultApiKeyManager.createKey(user, body, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    return NextResponse.json(
      {
        success: true,
        ...created
      },
      {
        status: 201,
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
