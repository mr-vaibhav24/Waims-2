import { describe, it, expect } from 'vitest';
import { buildCsp, securityHeaders } from './security-headers';

describe('security headers', () => {
  it('production CSP has no unsafe-eval or localhost sources', () => {
    const csp = buildCsp(true);
    expect(csp).not.toMatch(/'unsafe-eval'/);
    expect(csp).not.toContain('localhost');
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('HSTS only in production; legacy XSS auditor disabled', () => {
    expect(securityHeaders(true)['Strict-Transport-Security']).toBeDefined();
    expect(securityHeaders(false)['Strict-Transport-Security']).toBeUndefined();
    expect(securityHeaders(true)['X-XSS-Protection']).toBe('0');
  });
});
