import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

describe('GET /api/locale (P1-T05 Language Switcher)', () => {
  it('sets waims_locale=hi and redirects back to safe relative path', () => {
    const req = new NextRequest('http://localhost:3000/api/locale?l=hi&next=/pricing');
    const res = GET(req);

    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('http://localhost:3000/pricing');
    expect(res.cookies.get('waims_locale')?.value).toBe('hi');
  });

  it('switches cleanly back to en and ignores unsupported locale values', () => {
    const enRes = GET(new NextRequest('http://localhost:3000/api/locale?l=en&next=/books'));
    expect(enRes.status).toBe(303);
    expect(enRes.cookies.get('waims_locale')?.value).toBe('en');

    const badRes = GET(new NextRequest('http://localhost:3000/api/locale?l=fr&next=/'));
    expect(badRes.status).toBe(303);
    expect(badRes.cookies.get('waims_locale')).toBeUndefined();
  });

  it('blocks external open redirects by falling back to /', () => {
    for (const malicious of ['https://evil.example/steal', '//evil.example/phish', 'javascript:alert(1)']) {
      const req = new NextRequest(
        `http://localhost:3000/api/locale?l=hi&next=${encodeURIComponent(malicious)}`
      );
      const res = GET(req);
      expect(res.status).toBe(303);
      expect(res.headers.get('location')).toBe('http://localhost:3000/');
    }
  });
});
