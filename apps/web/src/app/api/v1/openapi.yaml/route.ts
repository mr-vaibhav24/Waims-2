import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { buildOpenApiSpec, serializeOpenApiToYaml } from '@waims/db';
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
  const yaml = serializeOpenApiToYaml(buildOpenApiSpec(origin));
  const response = new NextResponse(yaml, {
    status: 200,
    headers: {
      'Content-Type': 'application/yaml; charset=utf-8',
      'Content-Disposition': 'inline; filename="waims-openapi-3.1.yaml"'
    }
  });
  return applyPublicApiHeaders(response, requestId, undefined, 'public, max-age=300');
}
