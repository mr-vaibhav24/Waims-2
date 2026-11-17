import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { toSafeErrorResponse } from '@waims/types';
import { defaultPublicCatalogRepository } from '@waims/db';
import {
  authenticatePublicApiRequest,
  createPublicApiPreflightResponse,
  publicApiError
} from '../../../../../lib/public-api-auth';

const UuidSchema = z.string().uuid();

export async function OPTIONS() {
  return createPublicApiPreflightResponse();
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ publicationId: string }> }
) {
  const auth = authenticatePublicApiRequest(request, 'qrate:read');
  if (!auth.ok) return auth.response;

  const { publicationId } = await context.params;
  if (!UuidSchema.safeParse(publicationId).success) {
    return publicApiError(
      400,
      'INVALID_PUBLICATION_ID',
      'Publication ID must be a valid UUID.',
      auth.requestId,
      auth.rateLimit
    );
  }

  try {
    const card = await defaultPublicCatalogRepository.getQrateCardByPublicationIdAsync(publicationId);
    if (!card) {
      return publicApiError(
        404,
        'QRATE_CARD_NOT_FOUND',
        `Assessor-confirmed Qrate card for publication '${publicationId}' was not found.`,
        auth.requestId,
        auth.rateLimit
      );
    }

    return auth.finish(
      NextResponse.json({
        success: true,
        data: card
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
