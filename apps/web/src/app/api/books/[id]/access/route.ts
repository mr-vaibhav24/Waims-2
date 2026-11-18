import { NextRequest, NextResponse } from 'next/server';
import { defaultPaywallService } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { getSessionUser } from '@/lib/auth-helper';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: bookId } = await params;

  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'book-access' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const user = getSessionUser(req);
  const searchParams = req.nextUrl.searchParams;
  const chapterId = searchParams.get('chapterId') || undefined;
  const contentType = (searchParams.get('contentType') as 'page' | 'audio' | 'pdf') || 'page';

  const config = defaultPaywallService.getBookAccessConfig(bookId);

  const check = defaultPaywallService.canAccessContent({
    userId: user?.id,
    userRole: user?.role,
    bookId,
    chapterId,
    contentType,
  });

  return NextResponse.json({
    success: true,
    allowed: check.allowed,
    reason: check.reason,
    isPaywalled: config.accessLevel === 'paid',
    previewChapterId: config.previewChapterId,
    requiresPlan: check.requiresPlan,
    message: check.message,
  });
}
