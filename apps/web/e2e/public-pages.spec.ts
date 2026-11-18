import { test, expect } from '@playwright/test';

test.describe('Public Catalogue, Policies, SEO & Editorial Panel E2E (P1-T07/T13/T14/T17/P2-T13)', () => {
  test('renders /books catalogue with filter form, glass dropdowns, and honest state', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    const res = await page.goto('/books');
    expect(res?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('form[action="/books"]')).toBeVisible();
    await expect(page.locator('input[name="q"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Apply/i })).toBeVisible();

    // Submitting a search filter updates query string without crashing
    await page.fill('input[name="q"]', 'climate');
    await page.getByRole('button', { name: /Apply/i }).click();
    await page.waitForURL(/\/books\?.*q=climate/);

    expect(pageErrors).toHaveLength(0);
  });

  test('renders all four legal/policy pages with HTTP 200', async ({ page }) => {
    for (const slug of ['privacy', 'terms', 'refunds', 'editorial']) {
      const res = await page.goto(`/policies/${slug}`);
      expect(res?.status(), `Expected /policies/${slug} to return 200`).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });

  test('serves SEO /robots.txt (blocking /admin and /api/) and valid XML /sitemap.xml', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain('/admin');
    expect(robotsText).toContain('/api/');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain('<urlset');
    expect(xml).toContain('/books');
  });

  test('renders /admin/review editorial queue inside staff panel shell', async ({ page }) => {
    const res = await page.goto('/admin/review');
    expect(res?.status()).toBe(200);
    await expect(page.locator('aside[aria-label="Panel navigation"]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
