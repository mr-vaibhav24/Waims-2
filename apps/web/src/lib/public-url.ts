import type { NextRequest } from 'next/server';

/**
 * Returns the public canonical base URL for the application.
 * Strips any internal Docker/Hostinger 0.0.0.0 or container socket hosts.
 */
export function getPublicBaseUrl(request?: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && !envUrl.includes('0.0.0.0') && !envUrl.includes('localhost')) {
    return envUrl.replace(/\/$/, '');
  }

  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
    if (forwardedHost && !forwardedHost.includes('0.0.0.0') && !forwardedHost.includes('localhost')) {
      return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, '');
    }

    const host = request.headers.get('host');
    if (host && !host.includes('0.0.0.0') && !host.includes('localhost')) {
      const proto = request.headers.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
      return `${proto}://${host}`.replace(/\/$/, '');
    }
  }

  return 'https://waims.vbdf2047.in';
}
