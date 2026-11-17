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
  context: { params: Promise<{ id: string }> }
) {
  const auth = authenticatePublicApiRequest(request, 'authors:read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return publicApiError(
      400,
      'INVALID_AUTHOR_ID',
      'Author ID must be a valid UUID.',
      auth.requestId,
      auth.rateLimit
    );
  }

  try {
    const author = await defaultPublicCatalogRepository.getAuthorByIdAsync(id);
    if (!author) {
      return publicApiError(
        404,
        'AUTHOR_NOT_FOUND',
        `Public author profile '${id}' was not found.`,
        auth.requestId,
        auth.rateLimit
      );
    }

    return auth.finish(
      NextResponse.json({
        success: true,
        data: author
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
