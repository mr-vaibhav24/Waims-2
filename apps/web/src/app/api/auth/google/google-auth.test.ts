import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as startGoogleAuth } from './route';
import { GET as googleCallback } from './callback/route';

describe('Google OAuth Routes', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    process.env.NEXT_PUBLIC_APP_URL = 'https://waims.vbdf2047.in';
    vi.restoreAllMocks();
  });

  describe('GET /api/auth/google', () => {
    it('redirects to accounts.google.com with proper OAuth parameters', async () => {
      const req = new NextRequest('https://waims.vbdf2047.in/api/auth/google?next=/studio');
      const res = await startGoogleAuth(req);

      expect(res.status).toBe(307);
      const location = res.headers.get('location');
      expect(location).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(location).toContain('client_id=test-client-id.apps.googleusercontent.com');
      expect(location).toContain('redirect_uri=https%3A%2F%2Fwaims.vbdf2047.in%2Fapi%2Fauth%2Fgoogle%2Fcallback');

      const cookies = res.cookies.get('waims_oauth_state');
      expect(cookies).toBeDefined();
      expect(cookies?.value).toBeTruthy();
    });

    it('returns 500 when GOOGLE_CLIENT_ID is missing', async () => {
      delete process.env.GOOGLE_CLIENT_ID;
      const req = new NextRequest('https://waims.vbdf2047.in/api/auth/google');
      const res = await startGoogleAuth(req);
      expect(res.status).toBe(500);
      const data = await res.json();
      expect(data.error).toContain('GOOGLE_CLIENT_ID');
    });
  });

  describe('GET /api/auth/google/callback', () => {
    it('redirects with error if OAuth error query is present', async () => {
      const req = new NextRequest('https://waims.vbdf2047.in/api/auth/google/callback?error=access_denied');
      const res = await googleCallback(req);

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://waims.vbdf2047.in/login?error=access_denied');
    });

    it('handles successful Google token exchange and creates user session', async () => {
      const stateToken = 'sample-state-token-12345';
      const statePayload = Buffer.from(JSON.stringify({ state: stateToken, returnTo: '/studio' })).toString('base64url');

      // Mock Google token and userinfo endpoints
      const fetchMock = vi.fn().mockImplementation((url: string) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return Promise.resolve(
            new Response(JSON.stringify({ access_token: 'google-mock-access-token' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
        if (url === 'https://www.googleapis.com/oauth2/v3/userinfo') {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                sub: 'google-sub-998877',
                email: 'researcher.test@gmail.com',
                name: 'Dr. Test Researcher',
              }),
              {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }
            )
          );
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });
      globalThis.fetch = fetchMock;

      const req = new NextRequest(
        `https://waims.vbdf2047.in/api/auth/google/callback?code=mock-auth-code&state=${statePayload}`,
        {
          headers: {
            cookie: `waims_oauth_state=${stateToken}`,
          },
        }
      );

      const res = await googleCallback(req);

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://waims.vbdf2047.in/studio');

      const sessionCookie = res.cookies.get('waims_session');
      expect(sessionCookie).toBeDefined();
      expect(sessionCookie?.value).toBeTruthy();
    });
  });
});
