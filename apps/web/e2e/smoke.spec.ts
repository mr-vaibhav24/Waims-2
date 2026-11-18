import { test, expect } from '@playwright/test';

test.describe('WAIMS 2.0 Web Smoke Test', () => {
  test('home page renders WAIMS 2.0 hero, navigation, and search entry', async ({ page }) => {
    await page.goto('/');

    // Main WAIMS 2.0 brand logo in header
    await expect(page.getByRole('link', { name: 'WAIMS 2.0 home' })).toBeVisible();

    // Hero headline (P1-T06)
    const heroHeading = page.getByRole('heading', { level: 1 });
    await expect(heroHeading).toBeVisible();
    await expect(heroHeading).toContainText('Launch your ideas.');
    await expect(heroHeading).toContainText('Publish with credibility.');

    // Primary search input and CTA buttons
    await expect(page.getByRole('searchbox', { name: 'Search the catalogue' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start your project' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore books' })).toBeVisible();
  });
});
