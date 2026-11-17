import { NextRequest, NextResponse } from 'next/server';
import { TwoFactorVerifyRequestSchema, checkRateLimit } from '@waims/types';
import { defaultAuthEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { limit: 10, windowMs: 5 * 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many 2FA verification attempts. Please wait.' },
      { status: 429 }
    );
  }

  const sessionToken = request.cookies.get('waims_session')?.value;
  if (!sessionToken) {
    return NextResponse.json(
      { error: 'No active session found. Please sign in.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = TwoFactorVerifyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid 6-digit TOTP verification code' },
        { status: 400 }
      );
    }

    const result = defaultAuthEngine.verifySession2FA(sessionToken, parsed.data.totpCode);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || '2FA verification failed' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Two-factor authentication verified successfully',
      user: result.user
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '2FA verification error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
