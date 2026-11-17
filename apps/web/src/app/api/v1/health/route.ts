import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  applyPublicApiHeaders,
  createPublicApiPreflightResponse
} from '../../../../lib/public-api-auth';

export async function OPTIONS() {
  return createPublicApiPreflightResponse();
}

export async function GET() {
  const requestId = crypto.randomUUID();
  const response = NextResponse.json({
    status: 'ok',
    version: '1.0.0',
    openapi: '3.1.0',
    timestamp: new Date().toISOString()
  });
  return applyPublicApiHeaders(response, requestId, undefined, 'no-cache');
}
