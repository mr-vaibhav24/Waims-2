import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorResponse } from '@waims/types';
import { defaultPublicCatalogRepository } from '@waims/db';
import {
  authenticatePublicApiRequest,
  createPublicApiPreflightResponse,
  publicApiError
} from '../../../../../lib/public-api-auth';

export async function OPTIONS() {
  return createPublicApiPreflightResponse();
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = authenticatePublicApiRequest(request, 'institutions:read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id || id.length > 200) {
    return publicApiError(
      400,
      'INVALID_IDENTIFIER',
      'Institution identifier must be a valid UUID or slug.',
      auth.requestId,
      auth.rateLimit
    );
  }

  try {
    const institution = await defaultPublicCatalogRepository.getInstitutionByIdOrSlugAsync(id);
    if (!institution) {
      return publicApiError(
        404,
        'INSTITUTION_NOT_FOUND',
        `Verified institution '${id}' was not found.`,
        auth.requestId,
        auth.rateLimit
      );
    }

    return auth.finish(
      NextResponse.json({
        success: true,
        data: institution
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
