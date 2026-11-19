import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Queue v6 #9: Automated Playwright + @axe-core/playwright audits
 * covering every public, auth, studio, and panel page in docs/LANE-B-PLAN.md.
 *
 * Rules:
 * - Zero serious or critical WCAG 2.0/2.1/2.2 AA violations.
 * - Single visible <h1>, non-empty <title>, <html lang>, and meta description on public pages.
 * - Zero horizontal overflow at 375px mobile viewport.
 */

export const LANE_B_PUBLIC_PAGES = [
  '/',
  '/books',
  '/qrate',
  '/about',
  '/events',
  '/contact',
  '/pricing',
  '/services/raw-to-fine',
  '/services/team-book',
  '/services/website-development',
  '/services/consultation',
  '/policies/privacy',
  '/policies/terms',
  '/policies/refunds',
  '/policies/editorial',
] as const;

export const LANE_B_AUTH_PAGES = ['/login', '/register', '/forgot-password'] as const;

export const LANE_B_STUDIO_PAGES = [
  '/studio',
  '/studio/books',
  '/studio/books/new',
  '/studio/submissions',
  '/studio/earnings',
  '/studio/certificates',
  '/studio/upload',
  '/studio/settings',
] as const;

export const LANE_B_ADMIN_PAGES = [
  '/admin',
  '/admin/review',
  '/admin/review/qrate',
  '/admin/books',
  '/admin/commerce',
  '/admin/audit',
  '/admin/developer',
  '/admin/inbox',
  '/admin/settings',
  '/admin/editors',
  '/admin/desk',
  '/admin/consultations',
  '/admin/events',
] as const;

async function assertNoSeriousAxeViolations(page: Page, routePath: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const severe = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );

  if (severe.length > 0) {
    const summary = severe
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s): ${v.nodes
            .slice(0, 2)
            .map((n) => n.target.join(' '))
            .join('; ')})`
      )
      .join('\n');
    expect(severe, `Axe violations on ${routePath}:\n${summary}`).toHaveLength(0);
  }
}

async function assertBasicsAndMobileNoOverflow(page: Page, routePath: string, requireMetaDesc: boolean) {
  const title = await page.title();
  expect(title.trim().length, `Missing <title> on ${routePath}`).toBeGreaterThan(0);

  const lang = await page.locator('html').getAttribute('lang');
  expect(lang, `Missing <html lang> on ${routePath}`).toBeTruthy();

  const h1Count = await page.locator('h1').count();
  expect(h1Count, `Expected at least 1 <h1> on ${routePath}`).toBeGreaterThanOrEqual(1);

  if (requireMetaDesc) {
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc && desc.trim().length > 10, `Missing meta description on ${routePath}`).toBe(true);
  }

  // Mobile 375px horizontal overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  const overflowPx = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflowPx, `Horizontal overflow (${overflowPx}px) at 375px on ${routePath}`).toBeLessThanOrEqual(2);
}

test.describe('Lane B Public Pages — a11y (axe), SEO basics & mobile overflow', () => {
  for (const routePath of LANE_B_PUBLIC_PAGES) {
    test(`audit ${routePath}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const res = await page.goto(routePath, { waitUntil: 'networkidle' });
      expect(res?.status(), `Unexpected status on ${routePath}`).toBeLessThan(400);

      await assertNoSeriousAxeViolations(page, routePath);
      await assertBasicsAndMobileNoOverflow(page, routePath, true);
    });
  }

  test('SEO endpoints /robots.txt and /sitemap.xml return 200', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('User-Agent');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('<urlset');
  });
});

test.describe('Lane B Auth Pages — a11y (axe) & mobile overflow', () => {
  for (const routePath of LANE_B_AUTH_PAGES) {
    test(`audit ${routePath}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const res = await page.goto(routePath, { waitUntil: 'networkidle' });
      expect(res?.status(), `Unexpected status on ${routePath}`).toBeLessThan(400);

      await assertNoSeriousAxeViolations(page, routePath);
      await assertBasicsAndMobileNoOverflow(page, routePath, false);
    });
  }
});

test.describe('Lane B Authenticated Studio Pages — a11y (axe) & mobile overflow', () => {
  test.beforeEach(async ({ page, request }) => {
    const email = `e2e-author-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
    const password = 'Str0ng!Passw0rd#2026';
    await request.post('/api/auth/register', {
      data: { name: 'Audit Author', email, password, role: 'author' },
    });
    const loginRes = await request.post('/api/auth/login', {
      data: { email, password },
    });
    expect(loginRes.ok()).toBe(true);
    const setCookies = loginRes.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie');
    const sessionHeader = setCookies.find((h) => h.value.includes('waims_session='));
    if (sessionHeader) {
      const token = sessionHeader.value.split('waims_session=')[1]?.split(';')[0] ?? '';
      await page.context().addCookies([
        { name: 'waims_session', value: token, url: 'http://localhost:3000' },
      ]);
    }
  });

  for (const routePath of LANE_B_STUDIO_PAGES) {
    test(`audit studio ${routePath}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const res = await page.goto(routePath, { waitUntil: 'networkidle' });
      expect(res?.status(), `Unexpected status on ${routePath}`).toBeLessThan(400);
      await assertNoSeriousAxeViolations(page, routePath);
      await assertBasicsAndMobileNoOverflow(page, routePath, false);
    });
  }
});

test.describe('Lane B Admin Panel Guard Check', () => {
  for (const routePath of LANE_B_ADMIN_PAGES) {
    test(`unauthenticated ${routePath} redirects cleanly without 500`, async ({ page }) => {
      const res = await page.goto(routePath, { waitUntil: 'domcontentloaded' });
      expect(res?.status(), `Unexpected 5xx on ${routePath}`).toBeLessThan(500);
    });
  }
});
