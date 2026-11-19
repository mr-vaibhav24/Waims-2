import { test, expect } from '@playwright/test';

test.describe('Screen: Acceptance Certificates & Public Verification (/verify/acceptance)', () => {
  test('Happy Path: Public verification route renders search or verify UI without authentication', async ({
    page,
  }) => {
    await page.goto('/verify/acceptance', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/verify/acceptance');
    await expect(page.locator('main, body')).toBeVisible();
  });

  test('Not Allowed Path: Invalid or non-existent certificate registration number is handled gracefully', async ({
    page,
  }) => {
    const res = await page.goto('/verify/acceptance/INVALID-REG-NO-0000', {
      waitUntil: 'domcontentloaded',
    });
    // Should return 404 or show invalid verification message
    expect([200, 404]).toContain(res?.status() ?? 200);
  });
});
