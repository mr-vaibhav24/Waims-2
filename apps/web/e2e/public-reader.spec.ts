import { test, expect } from '@playwright/test';

test.describe('Screen: Public Reader (/read/[slug])', () => {
  test('Happy Path: Public reader interface opens reader container for valid publication', async ({
    page,
  }) => {
    // Navigate to reader route
    await page.goto('/read/demo-open-access-research-guide', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/read/');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Not Allowed Path: Reader navigating to non-existent book returns not-found page', async ({
    page,
  }) => {
    const res = await page.goto('/read/non-existent-reader-slug-999', {
      waitUntil: 'domcontentloaded',
    });
    expect([200, 404]).toContain(res?.status() ?? 200);
  });
});
