import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  clientIp,
  type ApiKeyRateLimitInfo,
  type ApiKeyScope,
  type ApiKeySummary
} from '@waims/types';
import { defaultApiKeyManager } from '@waims/db';

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'X-API-Key, Authorization, Content-Type',
  'Access-Control-Expose-Headers':
    'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Request-Id, Retry-After',
  'X-Content-Type-Options': 'nosniff'
};

export function createPublicApiPreflightResponse(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: PUBLIC_CORS_HEADERS
  });
}

export function extractClientIp(request: NextRequest): string {
  // Uses @waims/types clientIp() (QC P1-T08): trusts x-real-ip or right-most proxy-added X-Forwarded-For hop
  return clientIp(request);
}

export function applyPublicApiHeaders(
  response: NextResponse,
  requestId: string,
  rateLimit?: ApiKeyRateLimitInfo,
  cacheControl = 'public, max-age=60, stale-while-revalidate=120'
): NextResponse {
  for (const [k, v] of Object.entries(PUBLIC_CORS_HEADERS)) {
    response.headers.set(k, v);
  }
  response.headers.set('X-Request-Id', requestId);
  response.headers.set('Cache-Control', cacheControl);

  if (rateLimit) {
    response.headers.set('X-RateLimit-Limit', String(rateLimit.limit));
    response.headers.set('X-RateLimit-Remaining', String(rateLimit.remaining));
    response.headers.set('X-RateLimit-Reset', String(rateLimit.resetInSeconds));
  }

  return response;
}

export function publicApiError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  rateLimit?: ApiKeyRateLimitInfo
): NextResponse {
  const response = NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        requestId,
        docsUrl: '/developers/docs'
      }
    },
    { status }
  );

  applyPublicApiHeaders(response, requestId, rateLimit, 'no-store');
  if (status === 429 && rateLimit) {
    response.headers.set('Retry-After', String(rateLimit.resetInSeconds));
  }
  return response;
}

export type PublicApiAuthSuccess = {
  ok: true;
  apiKey: ApiKeySummary;
  rateLimit: ApiKeyRateLimitInfo;
  requestId: string;
  startedAt: number;
  finish: (response: NextResponse, cacheControl?: string) => NextResponse;
};

export type PublicApiAuthFailure = {
  ok: false;
  response: NextResponse;
};

/**
 * Authenticate a Public REST API v1 request using X-API-Key or Authorization: Bearer <key>.
 * Enforces hashed key verification, scope authorization, and per-key sliding-window rate limits.
 */
export function authenticatePublicApiRequest(
  request: NextRequest,
  requiredScope: ApiKeyScope
): PublicApiAuthSuccess | PublicApiAuthFailure {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  const ipAddress = extractClientIp(request);

  // OWASP A02/A09: Reject API keys passed in query strings to prevent log leakage
  const url = new URL(request.url);
  if (url.searchParams.has('api_key') || url.searchParams.has('apiKey')) {
    return {
      ok: false,
      response: publicApiError(
        401,
        'API_KEY_IN_QUERY_FORBIDDEN',
        'Passing API keys in query parameters is forbidden. Use the X-API-Key or Authorization: Bearer header.',
        requestId
      )
    };
  }

  const headerKey = request.headers.get('x-api-key');
  const authHeader = request.headers.get('authorization');
  let rawKey: string | null = headerKey;

  if (!rawKey && authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match) {
      rawKey = match[1].trim();
    }
  }

  const verification = defaultApiKeyManager.verifyKey(rawKey, {
    requiredScope,
    ipAddress
  });

  if (!verification.valid || !verification.apiKey || !verification.rateLimit) {
    const status = verification.httpStatus ?? 401;
    if (verification.apiKey) {
      defaultApiKeyManager.recordUsage(verification.apiKey.id, {
        endpoint: url.pathname,
        method: request.method,
        statusCode: status,
        latencyMs: Date.now() - startedAt,
        ipAddress
      });
    }
    return {
      ok: false,
      response: publicApiError(
        status,
        verification.errorCode ?? 'API_KEY_INVALID',
        verification.errorMessage ?? 'Invalid API key.',
        requestId,
        verification.rateLimit
      )
    };
  }

  const apiKey = verification.apiKey;
  const rateLimit = verification.rateLimit;

  return {
    ok: true,
    apiKey,
    rateLimit,
    requestId,
    startedAt,
    finish(response: NextResponse, cacheControl?: string) {
      applyPublicApiHeaders(response, requestId, rateLimit, cacheControl);
      defaultApiKeyManager.recordUsage(apiKey.id, {
        endpoint: url.pathname,
        method: request.method,
        statusCode: response.status,
        latencyMs: Date.now() - startedAt,
        ipAddress
      });
      return response;
    }
  };
}
