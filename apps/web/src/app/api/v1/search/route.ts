import { NextRequest, NextResponse } from 'next/server';
import { PublicSearchQuerySchema, toSafeErrorResponse } from '@waims/types';
import { defaultPublicCatalogRepository } from '@waims/db';
import {
  authenticatePublicApiRequest,
  createPublicApiPreflightResponse,
  publicApiError
} from '../../../../lib/public-api-auth';

export async function OPTIONS() {
  return createPublicApiPreflightResponse();
}

export async function GET(request: NextRequest) {
  const auth = authenticatePublicApiRequest(request, 'search:read');
  if (!auth.ok) return auth.response;

  const sp = new URL(request.url).searchParams;
  const parsed = PublicSearchQuerySchema.safeParse({
    q: sp.get('q') ?? '',
    entityType: sp.get('entityType') ?? undefined,
    language: sp.get('language') ?? undefined,
    page: sp.get('page') ?? undefined,
    limit: sp.get('limit') ?? undefined
  });

  if (!parsed.success) {
    return publicApiError(
      400,
      'INVALID_QUERY_PARAMETERS',
      parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      auth.requestId,
      auth.rateLimit
    );
  }

  try {
    const result = await defaultPublicCatalogRepository.searchPublicAsync(parsed.data);
    return auth.finish(
      NextResponse.json({
        success: true,
        ...result
      })
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return publicApiError(
      safe.status,
      safe.body.error.code,
      safe.body.error.message,
      auth.requestId,
      auth.rateLimit
    );
  }
}
