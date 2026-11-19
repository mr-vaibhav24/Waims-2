import { describe, it, expect } from 'vitest';
import {
  SlidingWindowRateLimiter,
  sanitizeHtml,
  escapeHtml,
  validateInput,
  AppError,
  toSafeErrorResponse
} from './index';
import { z } from 'zod';
import { checkRateLimit, clientIp } from './security/rate-limiter';

describe('Security Baseline Suite (OWASP Top 10)', () => {
  describe('SlidingWindowRateLimiter', () => {
    it('enforces maximum request limits within time window', () => {
      const limiter = new SlidingWindowRateLimiter({ windowMs: 1000, maxRequests: 2 });
      const now = 100000;

      const req1 = limiter.check('user-1', now);
      expect(req1.allowed).toBe(true);
      expect(req1.remaining).toBe(1);

      const req2 = limiter.check('user-1', now + 100);
      expect(req2.allowed).toBe(true);
      expect(req2.remaining).toBe(0);

      const req3 = limiter.check('user-1', now + 200);
      expect(req3.allowed).toBe(false);

      // After window passes
      const req4 = limiter.check('user-1', now + 1100);
      expect(req4.allowed).toBe(true);
    });
  });

  describe('HTML Sanitizer & Injection Prevention', () => {
    it('neutralizes malicious scripts and inline handlers', () => {
      const dirty = '<p>Normal text</p><script>alert("XSS")</script><img src="x" onerror="stealCookie()">';
      const clean = sanitizeHtml(dirty);
      expect(clean).not.toContain('<script>');
      expect(clean).not.toContain('onerror');
      expect(clean).toContain('<p>Normal text</p>');
    });

    it('blocks known regex-sanitizer bypasses', () => {
      const cases = [
        '<a href=javascript:alert(1)>x</a>',
        '<a href="jav&#x61;script:alert(1)">x</a>',
        '<a href="  javascript:alert(1)">x</a>',
        '<svg/onload=alert(1)>',
        '<scr<script>ipt>alert(1)</script>',
        '<img src=x onerror=alert(1)//',
        '<p style="background:url(javascript:alert(1))">x</p>',
        '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>'
      ];
      for (const c of cases) {
        const out = sanitizeHtml(c);
        expect(out).not.toMatch(/<(?!\/?(p|a)\b)[a-z]/i);
        expect(out).not.toMatch(/href="[^"]*script:/i);
        expect(out).not.toMatch(/<[a-z][^>]*\son\w+=/i);
        expect(out).not.toContain('style=');
      }
    });

    it('keeps safe links and formatting', () => {
      expect(sanitizeHtml('<p><strong>Hi</strong> <a href="https://waims.co.in" onclick="x()">site</a></p>'))
        .toBe('<p><strong>Hi</strong> <a href="https://waims.co.in" rel="nofollow noopener noreferrer">site</a></p>');
    });

    it('keeps safe heading ids but drops risky ones', () => {
      expect(sanitizeHtml('<h2 id="sec-intro">A</h2>')).toBe('<h2 id="sec-intro">A</h2>');
      expect(sanitizeHtml('<h2 id="config">A</h2>')).toBe('<h2>A</h2>');
      expect(sanitizeHtml('<h2 id="x" onclick="y">A</h2>')).toBe('<h2>A</h2>');
    });

    it('escapes raw HTML entities', () => {
      const raw = '<h1>Title & "Quotes"</h1>';
      const escaped = escapeHtml(raw);
      expect(escaped).toBe('&lt;h1&gt;Title &amp; &quot;Quotes&quot;&lt;/h1&gt;');
    });
  });

  describe('Validation & Fail-Closed Error Handler', () => {
    it('validates schema input safely', () => {
      const schema = z.object({ age: z.number().min(18) });
      const invalid = validateInput(schema, { age: 12 });
      expect(invalid.success).toBe(false);
      if (!invalid.success) {
        expect(invalid.errors.age).toBeDefined();
      }
    });

    it('prevents internal stack traces leaking to clients', () => {
      const internalErr = new Error('Database password failed: connection timeout');
      const safe = toSafeErrorResponse(internalErr);
      expect(safe.status).toBe(500);
      expect(safe.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(safe.body.error.message).not.toContain('Database password');
    });

    it('passes operational AppError with intended status code', () => {
      const notFound = new AppError('Book manuscript not found', 404, 'NOT_FOUND');
      const safe = toSafeErrorResponse(notFound);
      expect(safe.status).toBe(404);
      expect(safe.body.error.code).toBe('NOT_FOUND');
      expect(safe.body.error.message).toBe('Book manuscript not found');
    });
  });

  describe('checkRateLimit (QC regression)', () => {
    const req = (ip: string, xff?: string) => ({
      url: 'http://localhost/api/auth/login',
      headers: { get: (n: string) => (n === 'x-real-ip' ? ip : n === 'x-forwarded-for' ? xff ?? null : null) }
    });

    it('actually blocks after the limit when options are passed', () => {
      const opts = { limit: 3, windowMs: 60000, bucket: 'test-login' };
      const r = [1, 2, 3, 4].map(() => checkRateLimit(req('10.0.0.1'), opts));
      expect(r.map((x) => x.allowed)).toEqual([true, true, true, false]);
    });

    it('ignores a spoofed left-most X-Forwarded-For entry', () => {
      const h = (xff: string) => ({ get: (n: string) => (n === 'x-forwarded-for' ? xff : null) });
      expect(clientIp({ headers: h('1.2.3.4, 203.0.113.9') })).toBe('203.0.113.9');
      expect(clientIp({ headers: h('5.6.7.8, 203.0.113.9') })).toBe('203.0.113.9');
    });
  });
});

describe('sanitizeHtml editor ink colours', () => {
  it('keeps only the three ink colours on span, normalised', async () => {
    const { sanitizeHtml } = await import('./security/sanitizer');
    expect(sanitizeHtml('<span style="color: rgb(159, 18, 57);">red</span>')).toBe('<span style="color: #9F1239">red</span>');
    expect(sanitizeHtml('<span style="color:#1e3a8a">blue</span>')).toBe('<span style="color: #1E3A8A">blue</span>');
  });
  it('drops any other style or colour', async () => {
    const { sanitizeHtml } = await import('./security/sanitizer');
    expect(sanitizeHtml('<span style="color:#ff0000">x</span>')).toBe('<span>x</span>');
    expect(sanitizeHtml('<span style="color:#9f1239;background:url(javascript:alert(1))">x</span>')).toBe('<span>x</span>');
    expect(sanitizeHtml('<p style="color:#9f1239">x</p>')).toBe('<p>x</p>');
  });
});

describe('sanitizeHtml · handwriting ink images', () => {
  const png = 'data:image/png;base64,' + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  it('keeps an inline PNG as a plain ink image', () => {
    expect(sanitizeHtml(`<p><img src="${png}" onerror="alert(1)" width="900"></p>`)).toBe(`<p><img src="${png}" alt="Handwriting" class="hand-ink"></p>`);
  });
  it('drops SVG, remote, javascript and malformed images', () => {
    for (const src of ['data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+', 'https://evil.example/t.png', 'javascript:alert(1)', 'data:image/png;base64,"><script>']) {
      expect(sanitizeHtml(`<img src="${src}">`)).not.toContain('<img');
    }
  });
});
