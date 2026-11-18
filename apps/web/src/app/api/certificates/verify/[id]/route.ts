import { NextRequest, NextResponse } from 'next/server';
import { defaultCertificateEngine, renderPrintableCertificateHtml } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/certificates/verify/[id]?format=html|vc
 * Public QR verification endpoint showing issuer, recipient, award, date & valid/revoked/tampered status.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'certs-verify' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { id } = await context.params;
    const verification = defaultCertificateEngine.verifyCertificate(id);
    if (verification.status === 'not_found') {
      return NextResponse.json({ success: false, verification }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format');
    const record = defaultCertificateEngine.getCertificate(id);

    if (format === 'html' && record) {
      return new NextResponse(renderPrintableCertificateHtml(record), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'none'; sandbox"
        }
      });
    }

    if (format === 'vc' && record) {
      return NextResponse.json(record.credential, {
        status: 200,
        headers: { 'Content-Type': 'application/vc+ld+json', 'Cache-Control': 'no-store' }
      });
    }

    return NextResponse.json(
      { success: true, verification },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
