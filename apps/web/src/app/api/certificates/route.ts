import { NextRequest, NextResponse } from 'next/server';
import { defaultCertificateEngine } from '@waims/db';
import {
  IssueCertificateRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/certificates?revocations=true
 * Publicly exposes the certificate revocation list.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'certs-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const revocations = defaultCertificateEngine.listRevocations();
    return NextResponse.json(
      { success: true, revocations },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

/**
 * POST /api/certificates
 * Admin-only issuance of Ed25519-signed Open Badges 3.0 verifiable certificates.
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'certs-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = IssueCertificateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid certificate payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const certificate = defaultCertificateEngine.issueCertificate(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, certificate }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
