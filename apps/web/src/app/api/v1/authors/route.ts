import { NextRequest, NextResponse } from 'next/server';
import { PublicAuthorsQuerySchema, toSafeErrorResponse } from '@waims/types';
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
  const auth = authenticatePublicApiRequest(request, 'authors:read');
  if (!auth.ok) return auth.response;

  const sp = new URL(request.url).searchParams;
  const parsed = PublicAuthorsQuerySchema.safeParse({
    q: sp.get('q') ?? undefined,
    institution: sp.get('institution') ?? undefined,
    stream: sp.get('stream') ?? undefined,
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
    const result = await defaultPublicCatalogRepository.listAuthorsAsync(parsed.data);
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
