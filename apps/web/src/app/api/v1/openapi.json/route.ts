import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { buildOpenApiSpec } from '@waims/db';
import {
  applyPublicApiHeaders,
  createPublicApiPreflightResponse
} from '../../../../lib/public-api-auth';

export async function OPTIONS() {
  return createPublicApiPreflightResponse();
}

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const origin = new URL(request.url).origin;
  const spec = buildOpenApiSpec(origin);
  const response = NextResponse.json(spec);
  return applyPublicApiHeaders(response, requestId, undefined, 'public, max-age=300');
}
