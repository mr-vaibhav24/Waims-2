/**
 * Security headers (QC rewrite, P0-T14).
 * - Production drops 'unsafe-eval' and localhost connect sources, adds object-src 'none'
 *   and upgrade-insecure-requests, and sends HSTS.
 * - 'unsafe-inline' for scripts stays until P1-T05 (app shell) moves to nonce-based CSP
 *   with dynamic rendering; a nonce is already generated and passed as `x-nonce`.
 * - X-XSS-Protection is set to 0 (OWASP: the legacy auditor causes more harm than good).
 */
export function buildCsp(isProd: boolean): string {
  return [
    "default-src 'self'",
    isProd ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' blob: data: https:",
    "font-src 'self' https://fonts.gstatic.com",
    isProd ? "connect-src 'self'" : "connect-src 'self' http://localhost:* ws://localhost:*",
    "media-src 'self' blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    ...(isProd ? ['upgrade-insecure-requests'] : [])
  ].join('; ');
}

export function securityHeaders(isProd: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Security-Policy': buildCsp(isProd),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=(self)',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'X-XSS-Protection': '0'
  };
  if (isProd) headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return headers;
}
