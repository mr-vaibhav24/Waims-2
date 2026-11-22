import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import { getPublicBaseUrl } from '../../../../../lib/public-url';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const rawState = searchParams.get('state');
  const error = searchParams.get('error');

  const appUrl = getPublicBaseUrl(request);

  if (error || !code) {
    const errorMsg = encodeURIComponent(error || 'Google sign-in was canceled.');
    return new NextResponse(null, {
      status: 303,
      headers: { Location: `/login?error=${errorMsg}` },
    });
  }

  // Validate state cookie for CSRF protection
  const stateCookie = request.cookies.get('waims_oauth_state')?.value;
  let returnTo = '/studio';
  try {
    if (rawState) {
      const decoded = JSON.parse(Buffer.from(rawState, 'base64url').toString('utf8'));
      if (decoded.state !== stateCookie) {
        return new NextResponse(null, {
          status: 303,
          headers: { Location: '/login?error=Invalid+state+token' },
        });
      }
      if (decoded.returnTo && /^\/(?!\/)[\w\-./?=&#%]*$/.test(decoded.returnTo)) {
        returnTo = decoded.returnTo;
      }
    }
  } catch {
    if (rawState !== stateCookie) {
      return new NextResponse(null, {
        status: 303,
        headers: { Location: '/login?error=Invalid+state+token' },
      });
    }
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return new NextResponse(null, {
      status: 303,
      headers: { Location: '/login?error=Google+OAuth+not+configured' },
    });
  }

  const redirectUri = `${appUrl}/api/auth/google/callback`;

  try {
    // 1. Exchange code for access token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      console.error('[Google OAuth] Token exchange failed with status', tokenRes.status);
      return new NextResponse(null, {
        status: 303,
        headers: { Location: '/login?error=Failed+to+exchange+Google+authorization+code' },
      });
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    // 2. Fetch profile from Google
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!userRes.ok) {
      return new NextResponse(null, {
        status: 303,
        headers: { Location: '/login?error=Failed+to+retrieve+Google+user+profile' },
      });
    }

    const profile = await userRes.json();
    if (!profile.email) {
      return new NextResponse(null, {
        status: 303,
        headers: { Location: '/login?error=Google+account+did+not+provide+an+email' },
      });
    }

    // 3. Authenticate or create user in WAIMS
    const authResult = defaultAuthEngine.handleGoogleUser({
      id: profile.sub || profile.id,
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
    });

    if (!authResult.success || !authResult.sessionToken) {
      return new NextResponse(null, {
        status: 303,
        headers: { Location: '/login?error=Unable+to+create+session' },
      });
    }

    // Determine post-login redirect: direct authors & readers to /studio and admins to /admin
    let destination = returnTo && returnTo !== '/' ? returnTo : (authResult.user?.role === 'super_admin' || authResult.user?.role === 'admin' ? '/admin' : '/studio');
    if (authResult.requiresTwoFactor) {
      destination = '/verify-2fa';
    }

    // Browser resolves relative Location header against current origin (never internal 0.0.0.0 container host)
    const response = new NextResponse(null, {
      status: 303,
      headers: {
        Location: destination,
      },
    });

    // Set secure session cookie
    response.cookies.set('waims_session', authResult.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    // Clear OAuth state cookie
    response.cookies.delete('waims_oauth_state');

    return response;
  } catch (err: unknown) {
    console.error('[Google OAuth] Internal error:', err);
    return new NextResponse(null, {
      status: 303,
      headers: { Location: '/login?error=Authentication+service+error' },
    });
  }
}
