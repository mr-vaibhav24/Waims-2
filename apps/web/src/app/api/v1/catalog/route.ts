import { NextRequest, NextResponse } from 'next/server';
import { PublicCatalogQuerySchema, toSafeErrorResponse } from '@waims/types';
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
  const auth = authenticatePublicApiRequest(request, 'catalog:read');
  if (!auth.ok) return auth.response;

  const sp = new URL(request.url).searchParams;
  const rawQuery: Record<string, string | undefined> = {
    q: sp.get('q') ?? undefined,
    type: sp.get('type') ?? undefined,
    theme: sp.get('theme') ?? undefined,
    language: sp.get('language') ?? undefined,
    authorId: sp.get('authorId') ?? undefined,
    minQrateScore: sp.get('minQrateScore') ?? undefined,
    sort: sp.get('sort') ?? undefined,
    page: sp.get('page') ?? undefined,
    limit: sp.get('limit') ?? undefined
  };

  const parsed = PublicCatalogQuerySchema.safeParse(rawQuery);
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
    const result = await defaultPublicCatalogRepository.listCatalogAsync(parsed.data);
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
