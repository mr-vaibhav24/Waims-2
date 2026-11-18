import { describe, it, expect } from 'vitest';
import {
  TOP_50_LEGACY_REDIRECT_RULES,
  resolveLegacyRedirect,
  sanitizeRedirectDestination,
  RedirectTelemetryLogger,
} from './index';

describe('P8-T06 Old Site (waims.co.in) Retirement & 301 Redirects', () => {
  describe('P8-T06-S1: Canonical Mapping Table & Open Redirect Defense', () => {
    it('contains at least 50 mapped legacy rules with canonical target paths', () => {
      expect(TOP_50_LEGACY_REDIRECT_RULES.length).toBeGreaterThanOrEqual(50);
      for (const rule of TOP_50_LEGACY_REDIRECT_RULES) {
        expect(rule.legacyPath.startsWith('/')).toBe(true);
        expect(rule.targetPath.startsWith('/')).toBe(true);
      }
    });

    it('strictly prevents open redirect attacks by sanitizing target destinations', () => {
      expect(sanitizeRedirectDestination('//evil-phishing.com/steal')).toBe('/');
      expect(sanitizeRedirectDestination('https://malicious.com/exploit')).toBe('/');
      expect(sanitizeRedirectDestination('javascript:alert(1)')).toBe('/javascript:alert(1)');
      expect(sanitizeRedirectDestination('https://waims.org/catalog')).toBe('/catalog');
      expect(sanitizeRedirectDestination('/pricing')).toBe('/pricing');
    });
  });

  describe('P8-T06-S2: 301 Permanent Redirect Resolution Engine', () => {
    it('resolves legacy book URLs to WAIMS 2.0 catalog with HTTP 301', () => {
      const res1 = resolveLegacyRedirect('/books.php');
      expect(res1.isRedirect).toBe(true);
      expect(res1.statusCode).toBe(301);
      expect(res1.targetUrl).toBe('/catalog');

      const res2 = resolveLegacyRedirect('/book-publication');
      expect(res2.targetUrl).toBe('/catalog');
    });

    it('resolves legacy journal URLs with query parameters to journal catalog', () => {
      const res = resolveLegacyRedirect('/ijaresm.html');
      expect(res.isRedirect).toBe(true);
      expect(res.targetUrl).toBe('/catalog?type=journal');
    });

    it('resolves legacy author and submission pages to /publish', () => {
      expect(resolveLegacyRedirect('/author-guidelines').targetUrl).toBe('/publish');
      expect(resolveLegacyRedirect('/submit-paper.php').targetUrl).toBe('/publish');
      expect(resolveLegacyRedirect('/submission.html').targetUrl).toBe('/publish');
    });

    it('resolves legal, terms, and privacy pages to /privacy/dpdp and /terms', () => {
      expect(resolveLegacyRedirect('/privacy-policy').targetUrl).toBe('/privacy/dpdp');
      expect(resolveLegacyRedirect('/terms-and-conditions').targetUrl).toBe('/terms');
    });

    it('normalizes uppercase letters and trailing slashes cleanly', () => {
      const res = resolveLegacyRedirect('/SERVICES/');
      expect(res.isRedirect).toBe(true);
      expect(res.targetUrl).toBe('/pricing');
    });

    it('prepends canonical baseUrl when configured', () => {
      const res = resolveLegacyRedirect('/contact-us.php', { baseUrl: 'https://waims.org' });
      expect(res.targetUrl).toBe('https://waims.org/contact');
    });

    it('returns isRedirect: false for native WAIMS 2.0 routes', () => {
      expect(resolveLegacyRedirect('/checkout').isRedirect).toBe(false);
      expect(resolveLegacyRedirect('/pricing').isRedirect).toBe(false);
    });
  });

  describe('P8-T06-S3: 404 Telemetry Logger', () => {
    it('records 404 misses and tracks hit counts for unmapped legacy traffic', () => {
      const logger = new RedirectTelemetryLogger();
      logger.logMiss('/legacy-unknown-page.php', 'https://google.com', 'Mozilla/5.0');
      logger.logMiss('/legacy-unknown-page.php');

      const misses = logger.getMisses();
      expect(misses.length).toBe(1);
      expect(misses[0].path).toBe('/legacy-unknown-page.php');
      expect(misses[0].hits).toBe(2);
      expect(misses[0].referrer).toBe('https://google.com');
    });
  });
});

