import { test, expect } from '@playwright/test';

test.describe('WAIMS 2.0 Web Smoke Test', () => {
  test('home page renders with heading and active status badges', async ({ page }) => {
    await page.goto('/');

    // Verify main title renders
    const title = page.locator('h1');
    await expect(title).toBeVisible();
    await expect(title).toContainText('World Academic Publishing');

    // Verify active status badge
    const badge = page.getByText('WAIMS 2.0 Monorepo Active');
    await expect(badge).toBeVisible();

    // Verify cards render
    await expect(page.getByText('Next.js Web')).toBeVisible();
    await expect(page.getByText('Python Worker')).toBeVisible();
    await expect(page.getByText('Shared Packages')).toBeVisible();
  });
});
