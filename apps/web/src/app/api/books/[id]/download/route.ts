import { NextRequest, NextResponse } from 'next/server';
import { defaultPaywallService, defaultWatermarkService } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { getSessionUser } from '@/lib/auth-helper';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: bookId } = await params;

  // Rate limiting (20 downloads / min)
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'book-download' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const user = getSessionUser(req);

  // Server-side access check: Deny-by-default
  const access = defaultPaywallService.canAccessContent({
    userId: user?.id,
    userRole: user?.role,
    bookId,
    contentType: 'pdf',
  });

  if (!access.allowed) {
    return NextResponse.json(
      {
        error: 'Access denied: Active WAIMS Scholar Membership required for full PDF downloads',
        reason: access.reason,
        previewChapterId: access.previewChapterId,
        requiresPlan: access.requiresPlan || 'reader_monthly',
      },
      { status: 403 }
    );
  }

  // Generate watermarked PDF for member
  const watermarkConfig = defaultWatermarkService.createWatermarkConfig({
    userId: user?.id || 'guest-reader',
    userEmail: user?.email || 'open-access@waims.org',
    userName: user?.name || 'WAIMS Reader',
    bookId,
    bookTitle: `WAIMS Academic Monograph ${bookId}`,
  });

  const basePdf = Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Title (WAIMS Monograph ${bookId}) /Author (${user?.name || 'WAIMS Scholar'}) >>\nendobj\ntrailer\n<<>>\n%%EOF`,
    'utf-8'
  );

  const watermarkedBuffer = defaultWatermarkService.applyWatermark(
    basePdf,
    watermarkConfig
  );

  const safeBookId = bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'book';

  return new Response(new Uint8Array(watermarkedBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="waims-${safeBookId}-licensed.pdf"`,
      'X-Watermark-Hash': watermarkConfig.userHash,
      'X-Watermark-Time': watermarkConfig.downloadedAt,
    },
  });
}
