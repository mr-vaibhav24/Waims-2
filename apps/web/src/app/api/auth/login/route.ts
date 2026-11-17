import { NextRequest, NextResponse } from 'next/server';
import { LoginRequestSchema, checkRateLimit } from '@waims/types';
import { defaultAuthEngine } from '@waims/db';

export async function POST(request: NextRequest) {
  // IP rate limiting: 20 login attempts per 5 minutes per IP
  const rateLimit = checkRateLimit(request, { limit: 20, windowMs: 5 * 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts from this network. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = LoginRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    const result = defaultAuthEngine.login(parsed.data, { ip, userAgent });
    if (!result.success || !result.sessionToken) {
      return NextResponse.json(
        { error: result.error || 'Authentication failed' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      user: result.user,
      requiresTwoFactor: result.requiresTwoFactor
    });

    // Set secure session cookie
    response.cookies.set('waims_session', result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60 // 30 days
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Login failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
