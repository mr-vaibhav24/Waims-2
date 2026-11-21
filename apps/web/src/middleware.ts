import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { securityHeaders } from './security-headers';

export function middleware(request: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production';
  const nonce = btoa(crypto.randomUUID());

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // Lets server layouts know the current path (panel route guard, P1-T11).
  requestHeaders.set('x-pathname', request.nextUrl.pathname);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of Object.entries(securityHeaders(isProd))) {
    response.headers.set(name, value);
  }
  // The roadmap and style guide (dev only, Super Admin) are shown inside the admin panel at
  // /admin/roadmap and /admin/design-system, so they may be framed by this same site only. Everything
  // else keeps frame-ancestors 'none' / X-Frame-Options DENY.
  if (!isProd && /^\/admin\/dev\/(roadmap|design)(\/|$)/.test(request.nextUrl.pathname)) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN');
    response.headers.set('Content-Security-Policy', (response.headers.get('Content-Security-Policy') ?? '').replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
  }
  return response;
}

export const config = {
  // API routes are included too (nosniff, frame and referrer headers apply to JSON as well).
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
