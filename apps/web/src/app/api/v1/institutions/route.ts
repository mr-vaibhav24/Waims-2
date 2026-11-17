import { NextRequest, NextResponse } from 'next/server';
import { PublicInstitutionsQuerySchema, toSafeErrorResponse } from '@waims/types';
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
  const auth = authenticatePublicApiRequest(request, 'institutions:read');
  if (!auth.ok) return auth.response;

  const sp = new URL(request.url).searchParams;
  const parsed = PublicInstitutionsQuerySchema.safeParse({
    q: sp.get('q') ?? undefined,
    country: sp.get('country') ?? undefined,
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
    const result = await defaultPublicCatalogRepository.listInstitutionsAsync(parsed.data);
    return auth.finish(
      NextResponse.json({
        success: true,
        data: result.data,
        pagination: result.pagination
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
