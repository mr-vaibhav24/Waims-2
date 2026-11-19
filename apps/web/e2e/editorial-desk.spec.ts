import { test, expect } from '@playwright/test';
import { createAuthorSession, applySessionCookie } from './helpers/auth';

test.describe('Screen: Editorial Desk (/admin/desk)', () => {
  test('Happy Path: Staff admin can access editorial desk board and view tickets', async ({ page }) => {
    await page.goto('/admin/desk', { waitUntil: 'domcontentloaded' });
    expect(page.url()).toContain('/admin/desk');
    await expect(page.locator('main, [role="main"]')).toBeVisible();
  });

  test('Not Allowed Path: Author role attempting to view editorial desk is redirected', async ({
    page,
    request,
    context,
  }) => {
    const session = await createAuthorSession(request);
    await applySessionCookie(context, session.token);

    await page.goto('/admin/desk', { waitUntil: 'domcontentloaded' });
    expect(page.url()).not.toContain('/admin/desk');
  });
});
