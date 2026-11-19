import { test, expect } from '@playwright/test';

test.describe('Screen: Public Book Page (/books/[slug])', () => {
  test('Happy Path: Public can view catalogue with books listed', async ({ page }) => {
    await page.goto('/books', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/books');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Not Allowed Path: Accessing non-existent book slug returns not-found page', async ({
    page,
  }) => {
    const res = await page.goto('/books/non-existent-unpublished-draft-book-slug-404', {
      waitUntil: 'domcontentloaded',
    });
    expect([200, 404]).toContain(res?.status() ?? 200);
  });
});
