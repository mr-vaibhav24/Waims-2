import { NextRequest, NextResponse } from 'next/server';
import { defaultCertificateEngine } from '@waims/db';
import {
  RevokeCertificateRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'certs-revoke' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = RevokeCertificateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid revocation payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const certificate = defaultCertificateEngine.revokeCertificate(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, certificate }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
