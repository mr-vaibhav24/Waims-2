import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Events Admin (/admin/events)', () => {
  test('Happy Path: Staff admin can access events management screen', async ({ page }) => {
    await page.goto('/admin/events', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/admin/events');
    await expect(page.locator('main, [role="main"]')).toBeVisible();
  });

  test('Not Allowed Path: Author attempting to access admin events is redirected', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/admin/events', { waitUntil: 'domcontentloaded' });
    expect(page.url()).not.toContain('/admin/events');
  });
});
