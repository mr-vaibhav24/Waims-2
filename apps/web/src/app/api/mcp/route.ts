import { NextRequest, NextResponse } from 'next/server';
import { defaultApiKeyManager, defaultWaimsMcpServer } from '@waims/db';
import { checkRateLimit, clientIp, toSafeErrorResponse } from '@waims/types';

const NO_STORE = { 'Cache-Control': 'no-store' };

function extractApiKey(request: NextRequest): string | null {
  const xKey = request.headers.get('x-api-key')?.trim();
  if (xKey) return xKey;
  const auth = request.headers.get('authorization')?.trim();
  if (auth && /^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  return null;
}

/**
 * POST /api/mcp
 * Official Read-Only WAIMS MCP JSON-RPC 2.0 Endpoint (P7-T06).
 * Authenticated via P7-T04 Partner API Key (X-API-Key or Authorization: Bearer).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'waims-mcp' });
  if (!rl.allowed) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32029, message: 'Rate limit exceeded.' } },
      { status: 429, headers: NO_STORE }
    );
  }

  const rawKey = extractApiKey(request);
  if (!rawKey) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Missing WAIMS API key.' } },
      { status: 401, headers: NO_STORE }
    );
  }

  const authResult = defaultApiKeyManager.verifyKey(rawKey, {
    ipAddress: clientIp(request)
  });
  if (!authResult.valid || !authResult.apiKey) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: authResult.errorMessage ?? 'Unauthorized' } },
      { status: authResult.httpStatus ?? 401, headers: NO_STORE }
    );
  }

  try {
    const body = await request.json();
    const rpcResponse = await defaultWaimsMcpServer.handleJsonRpc(body, {
      grantedScopes: authResult.apiKey.scopes
    });
    const headers: Record<string, string> = { ...NO_STORE };
    if (authResult.rateLimit) {
      headers['X-RateLimit-Limit'] = String(authResult.rateLimit.limit);
      headers['X-RateLimit-Remaining'] = String(authResult.rateLimit.remaining);
    }
    return NextResponse.json(rpcResponse, { status: 200, headers });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: safe.body.error } },
      { status: safe.status, headers: NO_STORE }
    );
  }
}
