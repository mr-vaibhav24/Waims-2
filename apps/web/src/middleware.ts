import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { securityHeaders } from './security-headers';

export function middleware(request: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production';
  const nonce = btoa(crypto.randomUUID());

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of Object.entries(securityHeaders(isProd))) {
    response.headers.set(name, value);
  }
  return response;
}

export const config = {
  // API routes are included too (nosniff, frame and referrer headers apply to JSON as well).
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
