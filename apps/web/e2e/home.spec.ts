import { test, expect } from '@playwright/test';

test.describe('Home Page, CTAs & Bilingual Language Switch (P1-T05 / P1-T06)', () => {
  test('renders primary CTAs, 4-step workflow, services cards, and interactive header menus', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/');

    // Hero CTAs point to valid routes
    const startProjectLink = page.getByRole('link', { name: 'Start your project' }).first();
    await expect(startProjectLink).toHaveAttribute('href', '/register');

    const exploreBooksLink = page.getByRole('link', { name: 'Explore books' });
    await expect(exploreBooksLink).toHaveAttribute('href', '/books');

    // How publishing works section
    await expect(page.getByRole('heading', { name: 'How publishing works' })).toBeVisible();
    for (const step of ['Write', 'Review', 'Qrate', 'Launch']) {
      await expect(page.getByRole('heading', { name: step, exact: true })).toBeVisible();
    }

    // Services cards
    await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
    await expect(page.locator('section[aria-labelledby="svc"] a[href="/pricing"]')).toBeVisible();
    await expect(page.locator('section[aria-labelledby="svc"] a[href="/services/raw-to-fine"]')).toBeVisible();

    // Header mega-menu opens on click and closes on Escape
    const booksMenuButton = page.getByRole('button', { name: 'Books' });
    await booksMenuButton.click();
    await expect(booksMenuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: 'Open for chapters' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(booksMenuButton).toHaveAttribute('aria-expanded', 'false');

    expect(pageErrors).toHaveLength(0);
  });

  test('switches language from English to Hindi and back to English with cookie persistence', async ({ page, context }) => {
    await page.goto('/');

    // Start in English
    const heroHeading = page.getByRole('heading', { level: 1 });
    await expect(heroHeading).toContainText('Your book,');

    // Click Hindi language switch link
    const hindiLink = page.getByRole('link', { name: /हिन्दी/ });
    await expect(hindiLink).toHaveAttribute('href', '/api/locale?l=hi&next=%2F');
    await hindiLink.click();
    await page.waitForURL('**/');

    // Verify waims_locale=hi cookie and Devanagari Hindi copy
    const hiCookies = await context.cookies();
    expect(hiCookies.find((c) => c.name === 'waims_locale')?.value).toBe('hi');
    await expect(heroHeading).toContainText('आपकी पुस्तक,');
    await expect(heroHeading).toContainText('पूरी देखभाल से प्रकाशित।');
    await expect(page.getByRole('heading', { name: 'प्रकाशन कैसे होता है' })).toBeVisible();

    // Switch back to English
    const englishLink = page.getByRole('link', { name: /English/ });
    await expect(englishLink).toHaveAttribute('href', '/api/locale?l=en&next=%2F');
    await englishLink.click();
    await page.waitForURL('**/');

    const enCookies = await context.cookies();
    expect(enCookies.find((c) => c.name === 'waims_locale')?.value).toBe('en');
    await expect(heroHeading).toContainText('Your book,');
  });

  test('blocks open redirects on /api/locale and resolves core CTA destinations', async ({ page, request }) => {
    // Open-redirect guard check
    const redirectRes = await request.get('/api/locale?l=hi&next=https://evil.example/phish', {
      maxRedirects: 0
    });
    expect(redirectRes.status()).toBe(303);
    const location = redirectRes.headers()['location'] || '';
    expect(location).not.toContain('evil.example');
    expect(location.endsWith('/')).toBe(true);

    // Core public CTA destinations load cleanly (non-404)
    for (const path of ['/register', '/login', '/pricing']) {
      const response = await page.goto(path);
      expect(response?.status(), `Expected ${path} to return HTTP 200`).toBe(200);
    }
  });
});
